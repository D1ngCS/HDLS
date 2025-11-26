from django.http import JsonResponse
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from .models import Supplier, Inventory, InboundTransaction, OutboundTransaction, InventoryAdjustment, InventoryAlert
from .serializers import (
    SupplierSerializer,
    InventorySerializer,
    InboundTransactionSerializer,
    OutboundTransactionSerializer,
    InventoryAdjustmentSerializer,
    InventoryAlertSerializer,
)
from accounts.permissions import IsAdminOrPharmacist


def ping(request):
    return JsonResponse({"app": "inventory", "status": "ok"})


class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.all().order_by("-created_at")
    serializer_class = SupplierSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()
        search = (self.request.query_params.get("search") or "").strip()
        if search:
            filters = Q(supplier_name__icontains=search) | Q(supplier_code__icontains=search)
            try:
                filters |= Q(id=int(search))
            except (TypeError, ValueError):
                pass
            queryset = queryset.filter(filters)
        return queryset


class InventoryViewSet(viewsets.ModelViewSet):
    queryset = Inventory.objects.select_related("drug", "supplier").all().order_by("-updated_at")
    serializer_class = InventorySerializer
    permission_classes = [permissions.AllowAny]


class InboundTransactionViewSet(viewsets.ModelViewSet):
    queryset = InboundTransaction.objects.select_related("drug", "supplier", "received_by").all().order_by("-received_date")
    serializer_class = InboundTransactionSerializer
    permission_classes = [IsAdminOrPharmacist]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        # upsert inventory batch
        inv, _ = Inventory.objects.select_for_update().get_or_create(
            drug=data["drug"], batch_number=data["batch_number"], supplier=data["supplier"],
            defaults={
                "quantity_in_stock": 0,
                "unit_cost": data.get("unit_cost"),
                "manufacturing_date": data.get("manufacturing_date"),
                "expiry_date": data["expiry_date"],
                "status": "active",
            }
        )
        inv.quantity_in_stock += data["quantity"]
        inv.unit_cost = data.get("unit_cost", inv.unit_cost)
        inv.manufacturing_date = data.get("manufacturing_date", inv.manufacturing_date)
        inv.expiry_date = data.get("expiry_date", inv.expiry_date)
        if inv.is_expired:
            inv.status = "expired"
        inv.save()
        instance = serializer.save()
        return Response(self.get_serializer(instance).data, status=status.HTTP_201_CREATED)


class OutboundTransactionViewSet(viewsets.ModelViewSet):
    queryset = OutboundTransaction.objects.select_related("drug", "dispensed_by", "prescription").all().order_by("-dispensed_date")
    serializer_class = OutboundTransactionSerializer
    permission_classes = [IsAdminOrPharmacist]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        drug = data["drug"]
        need = data["quantity"]
        if need <= 0:
            raise ValidationError({"detail": "出库数量必须大于 0 / Quantity must be positive"})
        # FEFO: earliest expiry first
        queryset = (
            Inventory.objects.select_for_update()
            .filter(drug=drug, status="active", quantity_in_stock__gt=0)
            .order_by("expiry_date")
        )
        available = queryset.aggregate(total=Sum("quantity_in_stock")).get("total") or 0
        if available < need:
            raise ValidationError(
                {
                    "detail": f"药品「{drug.drug_name or drug.id}」库存不足，当前可用 {available}，请求 {need} / Insufficient stock"
                }
            )
        batches = list(queryset)
        remaining = need
        total_cost = 0
        for b in batches:
            if remaining <= 0:
                break
            take = min(b.quantity_in_stock, remaining)
            batch_number = b.batch_number
            unit_cost = b.unit_cost
            b.quantity_in_stock -= take
            depleted = b.quantity_in_stock <= 0
            if depleted:
                InventoryAlert.objects.create(
                    drug=drug,
                    alert_type="out_of_stock",
                    current_quantity=0,
                    alert_message=f"Batch {b.batch_number} out of stock",
                )
            if b.is_expired:
                b.status = "expired"
            if depleted:
                b.delete()
            else:
                b.save()
            remaining -= take
            total_cost += (unit_cost or 0) * take
            # record outbound per batch
            OutboundTransaction.objects.create(
                transaction_number=data["transaction_number"],
                drug=drug,
                batch_number=batch_number,
                quantity=take,
                unit_cost=unit_cost,
                total_cost=(unit_cost or 0) * take,
                dispensed_to=data.get("dispensed_to"),
                dispensed_by=data["dispensed_by"],
                dispensed_date=data.get("dispensed_date", timezone.now()),
                prescription=data.get("prescription"),
                department=data.get("department"),
                reason=data.get("reason"),
                notes=data.get("notes"),
                status="completed",
            )
        return Response({"ok": True, "total_cost": float(total_cost)}, status=status.HTTP_201_CREATED)


class InventoryAdjustmentViewSet(viewsets.ModelViewSet):
    queryset = InventoryAdjustment.objects.select_related("drug", "adjusted_by").all().order_by("-adjustment_date")
    serializer_class = InventoryAdjustmentSerializer
    permission_classes = [permissions.AllowAny]


class InventoryAlertViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = InventoryAlert.objects.select_related("drug").all().order_by("-created_at")
    serializer_class = InventoryAlertSerializer
    permission_classes = [permissions.AllowAny]
from django.shortcuts import render

# Create your views here.
