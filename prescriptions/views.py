from typing import Optional

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import transaction
from django.db.models import Q, Sum
from django.http import JsonResponse
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from accounts.permissions import IsInGroups
from inventory.models import Inventory, InventoryAlert, OutboundTransaction
from .models import Doctor, Patient, Prescription, PrescriptionItem
from .serializers import DoctorSerializer, PatientSerializer, PrescriptionSerializer


def ping(request):
    return JsonResponse({"app": "prescriptions", "status": "ok"})


def _is_admin(user):
    return user.is_superuser or user.groups.filter(name="Admin").exists()


def _is_doctor(user):
    return user.groups.filter(name="Doctor").exists()


def _is_pharmacist(user):
    return user.groups.filter(name="Pharmacist").exists()


def _is_patient(user):
    return user.groups.filter(name="Patient").exists()


class PatientViewSet(viewsets.ModelViewSet):
    serializer_class = PatientSerializer
    permission_classes = [permissions.IsAuthenticated]

    user_model = get_user_model()
    DEFAULT_PATIENT_PASSWORD = "123456"

    def _generate_unique_username(self, base_candidate: Optional[str]) -> str:
        candidate = (base_candidate or "").strip()
        if not candidate:
            candidate = f"patient{int(timezone.now().timestamp())}"
        safe_candidate = slugify(candidate) or candidate.replace(" ", "").lower()
        if not safe_candidate:
            safe_candidate = f"patient{int(timezone.now().timestamp())}"
        username = safe_candidate
        suffix = 1
        while self.user_model.objects.filter(username=username).exists():
            username = f"{safe_candidate}{suffix}"
            suffix += 1
        return username

    def _create_portal_user(self, payload, password=None):
        password = password or self.DEFAULT_PATIENT_PASSWORD
        username = self._generate_unique_username(
            payload.get("patient_number") or payload.get("full_name")
        )
        account = self.user_model.objects.create_user(
            username=username,
            password=password,
            first_name=payload.get("full_name") or "",
            email=payload.get("email") or "",
        )
        patient_group, _ = Group.objects.get_or_create(name="Patient")
        account.groups.add(patient_group)
        return account

    def _ensure_portal_user(self, patient: Patient, password=None):
        password = password or self.DEFAULT_PATIENT_PASSWORD
        account = patient.portal_user
        created = False
        if not account:
            account = self._create_portal_user(
                {
                    "patient_number": patient.patient_number,
                    "full_name": patient.full_name,
                    "email": patient.email,
                },
                password=password,
            )
            patient.portal_user = account
            patient.save(update_fields=["portal_user"])
            created = True
        else:
            fields = ["password"]
            account.set_password(password)
            if patient.full_name and account.first_name != patient.full_name:
                account.first_name = patient.full_name
                fields.append("first_name")
            if patient.email and account.email != patient.email:
                account.email = patient.email
                fields.append("email")
            account.save(update_fields=list(set(fields)))
            patient_group, _ = Group.objects.get_or_create(name="Patient")
            account.groups.add(patient_group)
        return account, created

    def get_queryset(self):
        user = self.request.user
        base = Patient.objects.all().order_by("-created_at")
        if not user.is_authenticated:
            return Patient.objects.none()
        if _is_admin(user) or _is_doctor(user):
            queryset = base
        elif _is_patient(user):
            queryset = base.filter(portal_user=user)
        else:
            queryset = Patient.objects.none()
        query = self.request.query_params.get("search") or self.request.query_params.get("q")
        if query:
            like = query.strip()
            queryset = queryset.filter(
                Q(patient_number__icontains=like)
                | Q(full_name__icontains=like)
                | Q(phone__icontains=like)
                | Q(email__icontains=like)
            )
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        if not _is_admin(user):
            raise PermissionDenied("仅管理员可创建患者 / Only admins may create patients")
        data = serializer.validated_data
        account = self._create_portal_user(data, password=self.DEFAULT_PATIENT_PASSWORD)
        serializer.save(portal_user=account)

    def perform_update(self, serializer):
        user = self.request.user
        patient = serializer.instance
        if _is_admin(user):
            serializer.save()
            return
        if _is_patient(user) and patient.portal_user_id == user.id:
            allowed = {
                "full_name",
                "phone",
                "email",
                "address",
                "insurance_number",
                "emergency_contact",
                "emergency_phone",
            }
            invalid_fields = set(serializer.validated_data.keys()) - allowed
            if invalid_fields:
                raise PermissionDenied("仅允许更新联系方式相关字段 / Only contact fields may be updated")
            serializer.save()
            return
        raise PermissionDenied("仅管理员可更新患者 / Only admins may update patients")

    def perform_destroy(self, instance):
        user = self.request.user
        if not _is_admin(user):
            raise PermissionDenied("仅管理员可删除患者 / Only admins may delete patients")
        instance.delete()

    @action(detail=False, methods=["get"], url_path="mine")
    def mine(self, request):
        if not _is_patient(request.user):
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
        patient = self.get_queryset().first()
        if not patient:
            return Response({}, status=status.HTTP_204_NO_CONTENT)
        return Response(self.get_serializer(patient).data)

    @action(detail=True, methods=["post"], url_path="reset-password")
    def reset_password(self, request, pk=None):
        if not _is_admin(request.user):
            raise PermissionDenied("仅管理员可重置密码 / Only admins may reset passwords")
        patient = self.get_object()
        password = (request.data.get("password") or "").strip() or self.DEFAULT_PATIENT_PASSWORD
        account, created = self._ensure_portal_user(patient, password=password)
        serializer = self.get_serializer(patient)
        return Response(
            {
                "username": account.username,
                "password": password,
                "created": created,
                "patient": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class DoctorViewSet(viewsets.ModelViewSet):
    serializer_class = DoctorSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base = Doctor.objects.all().order_by("-created_at")
        if not user.is_authenticated:
            return Doctor.objects.none()
        if _is_admin(user):
            queryset = base
        elif _is_doctor(user):
            queryset = base.filter(portal_user=user)
        else:
            queryset = Doctor.objects.none()
        query = self.request.query_params.get("search") or self.request.query_params.get("q")
        if query:
            like = query.strip()
            queryset = queryset.filter(
                Q(doctor_number__icontains=like)
                | Q(full_name__icontains=like)
                | Q(phone__icontains=like)
                | Q(email__icontains=like)
            )
        return queryset

    def perform_create(self, serializer):
        if not _is_admin(self.request.user):
            raise PermissionDenied("仅管理员可创建医生 / Only admins may create doctors")
        serializer.save()

    def perform_update(self, serializer):
        if not _is_admin(self.request.user):
            raise PermissionDenied("仅管理员可更新医生 / Only admins may update doctors")
        serializer.save()

    def perform_destroy(self, instance):
        if not _is_admin(self.request.user):
            raise PermissionDenied("仅管理员可删除医生 / Only admins may delete doctors")
        instance.delete()

    @action(detail=False, methods=["get"], url_path="mine")
    def mine(self, request):
        if not _is_doctor(request.user):
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
        doctor = self.get_queryset().first()
        if not doctor:
            return Response({}, status=status.HTTP_204_NO_CONTENT)
        return Response(self.get_serializer(doctor).data)


class PrescriptionViewSet(viewsets.ModelViewSet):
    serializer_class = PrescriptionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = (
            Prescription.objects.select_related("patient", "doctor")
            .prefetch_related("items")
            .all()
            .order_by("-prescription_date")
        )
        if not user.is_authenticated:
            return Prescription.objects.none()
        if _is_admin(user) or _is_pharmacist(user):
            return qs
        if _is_doctor(user):
            return qs.filter(doctor__portal_user=user)
        if _is_patient(user):
            return qs.filter(patient__portal_user=user)
        return Prescription.objects.none()

    def _doctor_for_user(self, user):
        return Doctor.objects.filter(portal_user=user).first()

    def _validate_items(self, items_data):
        if not items_data:
            raise ValidationError({"items": "处方至少需要包含一项药品 / At least one item is required"})

    def create(self, request, *args, **kwargs):
        user = request.user
        if not (_is_admin(user) or _is_doctor(user)):
            return Response({"detail": "仅医生或管理员可创建处方"}, status=status.HTTP_403_FORBIDDEN)
        data = request.data.copy()
        if _is_doctor(user):
            doctor = self._doctor_for_user(user)
            if not doctor:
                return Response({"detail": "当前账号未绑定医生信息"}, status=status.HTTP_400_BAD_REQUEST)
            data["doctor_id"] = doctor.id
        items = data.get("items") or []
        self._validate_items(items)
        with transaction.atomic():
            serializer = self.get_serializer(data=data)
            serializer.is_valid(raise_exception=True)
            items_data = serializer.validated_data.get("items", [])
            checked_drugs = set()
            for item in items_data:
                drug = item["drug"]
                if drug.id in checked_drugs:
                    continue
                required = sum(
                    it["quantity_prescribed"]
                    for it in items_data
                    if it["drug"].id == drug.id
                )
                available = (
                    Inventory.objects.select_for_update()
                    .filter(drug=drug, status="active", quantity_in_stock__gt=0)
                    .aggregate(total=Sum("quantity_in_stock"))
                    .get("total")
                    or 0
                )
                if available < required:
                    raise ValidationError(
                        {
                            "items": [
                                f"药品「{drug.drug_name or drug.id}」库存不足，当前可用 {available}，请求 {required} / Insufficient stock for drug {drug.drug_name or drug.id}"
                            ]
                        }
                    )
                checked_drugs.add(drug.id)
            self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(self.get_serializer(serializer.instance).data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_create(self, serializer):
        items_data = serializer.validated_data.pop("items", [])
        prescription = Prescription.objects.create(**serializer.validated_data)
        for item in items_data:
            PrescriptionItem.objects.create(prescription=prescription, **item)
        serializer.instance = (
            Prescription.objects.select_related("patient", "doctor").prefetch_related("items").get(pk=prescription.pk)
        )

    def update(self, request, *args, **kwargs):
        if not _is_admin(request.user):
            return Response({"detail": "仅管理员可修改处方"}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if not _is_admin(request.user):
            return Response({"detail": "仅管理员可修改处方"}, status=status.HTTP_403_FORBIDDEN)
        return super().partial_update(request, *args, **kwargs)

    def perform_update(self, serializer):
        items_data = serializer.validated_data.pop("items", None)
        instance = serializer.instance
        for attr, value in serializer.validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if items_data is not None:
            instance.items.all().delete()
            for item in items_data:
                PrescriptionItem.objects.create(prescription=instance, **item)

    def destroy(self, request, *args, **kwargs):
        if not _is_admin(request.user):
            return Response({"detail": "仅管理员可删除处方"}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        prescription = self.get_object()
        user = request.user
        can_cancel = _is_admin(user)
        if _is_doctor(user) and prescription.doctor.portal_user_id == user.id:
            can_cancel = True
        if not can_cancel:
            return Response({"detail": "无权撤回该处方"}, status=status.HTTP_403_FORBIDDEN)
        if prescription.status == "filled":
            return Response({"detail": "该处方已完成发药，无法撤回"}, status=status.HTTP_400_BAD_REQUEST)
        prescription.status = "cancelled"
        cancel_reason = request.data.get("notes")
        if cancel_reason:
            prescription.notes = cancel_reason
        prescription.save(update_fields=["status", "notes", "updated_at"])
        serializer = self.get_serializer(prescription)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="dispense")
    @transaction.atomic
    def dispense(self, request, pk=None):
        perm = IsInGroups(["Pharmacist", "Admin"])
        if not perm.has_permission(request, self):
            return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
        prescription = self.get_object()
        if prescription.status == "cancelled":
            return Response({"detail": "该处方已撤回，无法发药"}, status=status.HTTP_400_BAD_REQUEST)
        items = list(prescription.items.select_for_update().all())
        total_cost = 0
        for it in items:
            to_dispense = it.quantity_prescribed - it.quantity_dispensed
            if to_dispense <= 0:
                continue
            batches = (
                Inventory.objects.select_for_update()
                .filter(drug=it.drug, status="active", quantity_in_stock__gt=0)
                .order_by("expiry_date")
            )
            remaining = to_dispense
            for batch in batches:
                if remaining <= 0:
                    break
                take = min(batch.quantity_in_stock, remaining)
                batch.quantity_in_stock -= take
                if batch.quantity_in_stock == 0:
                    InventoryAlert.objects.create(
                        drug=it.drug,
                        alert_type="out_of_stock",
                        current_quantity=0,
                        alert_message=f"Batch {batch.batch_number} out of stock",
                    )
                if batch.is_expired:
                    batch.status = "expired"
                batch.save()
                remaining -= take
                it.quantity_dispensed += take
                OutboundTransaction.objects.create(
                    transaction_number=(
                        f"RX-{prescription.prescription_number}-{it.id}-{timezone.now().strftime('%Y%m%d%H%M%S')}"
                    ),
                    drug=it.drug,
                    batch_number=batch.batch_number,
                    quantity=take,
                    unit_cost=batch.unit_cost,
                    total_cost=(batch.unit_cost or 0) * take,
                    dispensed_by=request.user if request and request.user.is_authenticated else None,
                    dispensed_date=timezone.now(),
                    prescription=prescription,
                    reason="dispense",
                    status="completed",
                )
                total_cost += (batch.unit_cost or 0) * take
            if remaining > 0:
                raise ValidationError({"detail": f"{it.drug} 库存不足 / Not enough stock for {it.drug_id}"})
            it.status = "dispensed" if it.quantity_dispensed >= it.quantity_prescribed else "pending"
            it.save()

        if all(i.quantity_dispensed >= i.quantity_prescribed for i in prescription.items.all()):
            prescription.status = "filled"
        elif any(i.quantity_dispensed > 0 for i in prescription.items.all()):
            prescription.status = "partially_filled"
        prescription.save(update_fields=["status", "updated_at"])
        return Response(
            {
                "ok": True,
                "status": prescription.status,
                "total_cost": float(total_cost),
            },
            status=status.HTTP_200_OK,
        )
