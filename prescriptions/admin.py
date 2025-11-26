from django.contrib import admin
from .models import Patient, Doctor, Prescription, PrescriptionItem


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ("id", "patient_number", "full_name", "is_active", "created_at")
    search_fields = ("patient_number", "full_name", "phone", "email")
    list_filter = ("is_active",)


@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ("id", "doctor_number", "full_name", "department", "is_active")
    search_fields = ("doctor_number", "full_name", "department")
    list_filter = ("is_active",)


class PrescriptionItemInline(admin.TabularInline):
    model = PrescriptionItem
    extra = 0


@admin.register(Prescription)
class PrescriptionAdmin(admin.ModelAdmin):
    list_display = ("id", "prescription_number", "patient", "doctor", "status", "prescription_date")
    search_fields = ("prescription_number", "patient__full_name", "doctor__full_name")
    list_filter = ("status", "prescription_date")
    inlines = [PrescriptionItemInline]


@admin.register(PrescriptionItem)
class PrescriptionItemAdmin(admin.ModelAdmin):
    list_display = ("id", "prescription", "drug", "quantity_prescribed", "quantity_dispensed", "status")
    search_fields = ("prescription__prescription_number", "drug__drug_name")
    list_filter = ("status",)
