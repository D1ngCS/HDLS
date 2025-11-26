from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Patient, Doctor, Prescription, PrescriptionItem
from catalog.serializers import DrugSerializer

User = get_user_model()


class PatientSerializer(serializers.ModelSerializer):
    portal_user = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        allow_null=True,
        required=False,
    )
    gender_display = serializers.SerializerMethodField()
    portal_username = serializers.CharField(source="portal_user.username", read_only=True)
    portal_initial_password = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            "id",
            "patient_number",
            "full_name",
            "date_of_birth",
            "gender",
            "gender_display",
            "phone",
            "email",
            "address",
            "insurance_number",
            "emergency_contact",
            "emergency_phone",
            "allergies",
            "medical_history",
            "portal_user",
            "portal_username",
            "portal_initial_password",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_gender_display(self, obj):
        mapping = {"M": "男 / Male", "F": "女 / Female", "Other": "其他 / Other"}
        return mapping.get(obj.gender, obj.gender or "")

    def get_portal_initial_password(self, obj):
        return "123456" if obj.portal_user_id else ""


class DoctorSerializer(serializers.ModelSerializer):
    portal_user = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        allow_null=True,
        required=False,
    )

    class Meta:
        model = Doctor
        fields = [
            "id",
            "doctor_number",
            "full_name",
            "specialization",
            "department",
            "phone",
            "email",
            "license_number",
            "portal_user",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]


class PrescriptionItemSerializer(serializers.ModelSerializer):
    drug = DrugSerializer(read_only=True)
    drug_id = serializers.PrimaryKeyRelatedField(
        queryset=__import__("catalog.models", fromlist=["Drug"]).Drug.objects.all(),  # lazy import
        write_only=True,
        source="drug",
    )

    class Meta:
        model = PrescriptionItem
        fields = (
            "id",
            "drug",
            "drug_id",
            "quantity_prescribed",
            "quantity_dispensed",
            "dosage_instructions",
            "duration_days",
            "unit_price",
            "total_price",
            "status",
            "dispensed_by",
            "dispensed_date",
        )


class PrescriptionSerializer(serializers.ModelSerializer):
    patient = PatientSerializer(read_only=True)
    patient_id = serializers.PrimaryKeyRelatedField(queryset=Patient.objects.all(), write_only=True, source="patient")
    doctor = DoctorSerializer(read_only=True)
    doctor_id = serializers.PrimaryKeyRelatedField(queryset=Doctor.objects.all(), write_only=True, source="doctor")
    items = PrescriptionItemSerializer(many=True)
    patient_portal_user = serializers.IntegerField(source="patient.portal_user_id", read_only=True)
    doctor_portal_user = serializers.IntegerField(source="doctor.portal_user_id", read_only=True)

    class Meta:
        model = Prescription
        fields = (
            "id",
            "prescription_number",
            "patient",
            "patient_id",
            "doctor",
            "doctor_id",
            "patient_portal_user",
            "doctor_portal_user",
            "prescription_date",
            "diagnosis",
            "status",
            "total_amount",
            "notes",
            "items",
        )

    def create(self, validated_data):
        items_data = validated_data.pop("items", [])
        prescription = Prescription.objects.create(**validated_data)
        for item in items_data:
            PrescriptionItem.objects.create(prescription=prescription, **item)
        return prescription

    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if items_data is not None:
            instance.items.all().delete()
            for item in items_data:
                PrescriptionItem.objects.create(prescription=instance, **item)
        return instance
