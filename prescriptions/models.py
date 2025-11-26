from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Patient(models.Model):
    GENDER_CHOICES = (
        ("M", "Male"),
        ("F", "Female"),
        ("Other", "Other"),
    )

    id = models.AutoField(primary_key=True, db_column="patient_id")
    patient_number = models.CharField(max_length=50, unique=True, db_column="patient_number")
    full_name = models.CharField(max_length=100, db_column="full_name")
    date_of_birth = models.DateField(blank=True, null=True, db_column="date_of_birth")
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES, blank=True, null=True, db_column="gender")
    phone = models.CharField(max_length=20, blank=True, null=True, db_column="phone")
    email = models.EmailField(blank=True, null=True, db_column="email")
    address = models.TextField(blank=True, null=True, db_column="address")
    insurance_number = models.CharField(max_length=100, blank=True, null=True, db_column="insurance_number")
    emergency_contact = models.CharField(max_length=100, blank=True, null=True, db_column="emergency_contact")
    emergency_phone = models.CharField(max_length=20, blank=True, null=True, db_column="emergency_phone")
    allergies = models.TextField(blank=True, null=True, db_column="allergies")
    medical_history = models.TextField(blank=True, null=True, db_column="medical_history")
    portal_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="portal_user_id",
        related_name="patient_profiles",
    )
    is_active = models.BooleanField(default=True, db_column="is_active")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    updated_at = models.DateTimeField(auto_now=True, db_column="updated_at")

    class Meta:
        db_table = "patients"
        managed = False
        indexes = [
            models.Index(fields=["patient_number"]),
            models.Index(fields=["full_name"]),
            models.Index(fields=["portal_user"]),
        ]

    def __str__(self) -> str:
        return f"{self.full_name} ({self.patient_number})"


class Doctor(models.Model):
    id = models.AutoField(primary_key=True, db_column="doctor_id")
    doctor_number = models.CharField(max_length=50, unique=True, db_column="doctor_number")
    full_name = models.CharField(max_length=100, db_column="full_name")
    specialization = models.CharField(max_length=100, blank=True, null=True, db_column="specialization")
    department = models.CharField(max_length=100, blank=True, null=True, db_column="department")
    phone = models.CharField(max_length=20, blank=True, null=True, db_column="phone")
    email = models.EmailField(blank=True, null=True, db_column="email")
    license_number = models.CharField(max_length=100, blank=True, null=True, db_column="license_number")
    portal_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="portal_user_id",
        related_name="doctor_profiles",
    )
    is_active = models.BooleanField(default=True, db_column="is_active")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    updated_at = models.DateTimeField(auto_now=True, db_column="updated_at")

    class Meta:
        db_table = "doctors"
        managed = False
        indexes = [
            models.Index(fields=["doctor_number"]),
            models.Index(fields=["full_name"]),
            models.Index(fields=["portal_user"]),
        ]

    def __str__(self) -> str:
        return f"{self.full_name} ({self.doctor_number})"


class Prescription(models.Model):
    STATUS_CHOICES = (
        ("pending", "pending"),
        ("partially_filled", "partially_filled"),
        ("filled", "filled"),
        ("cancelled", "cancelled"),
    )

    id = models.AutoField(primary_key=True, db_column="prescription_id")
    prescription_number = models.CharField(max_length=50, unique=True, db_column="prescription_number")
    patient = models.ForeignKey(
        Patient,
        on_delete=models.PROTECT,
        related_name="prescriptions",
        db_column="patient_id",
        to_field="id",
    )
    doctor = models.ForeignKey(
        Doctor,
        on_delete=models.PROTECT,
        related_name="prescriptions",
        db_column="doctor_id",
        to_field="id",
    )
    prescription_date = models.DateTimeField(auto_now_add=True, db_column="prescription_date")
    diagnosis = models.TextField(blank=True, null=True, db_column="diagnosis")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_column="status")
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, db_column="total_amount")
    notes = models.TextField(blank=True, null=True, db_column="notes")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    updated_at = models.DateTimeField(auto_now=True, db_column="updated_at")

    class Meta:
        db_table = "prescriptions"
        managed = False
        indexes = [
            models.Index(fields=["prescription_number"]),
            models.Index(fields=["status"]),
            models.Index(fields=["prescription_date"]),
        ]

    def __str__(self) -> str:
        return self.prescription_number


class PrescriptionItem(models.Model):
    STATUS_CHOICES = (
        ("pending", "pending"),
        ("dispensed", "dispensed"),
        ("cancelled", "cancelled"),
    )

    id = models.AutoField(primary_key=True, db_column="item_id")
    prescription = models.ForeignKey(
        Prescription,
        on_delete=models.CASCADE,
        related_name="items",
        db_column="prescription_id",
        to_field="id",
    )
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.PROTECT,
        db_column="drug_id",
        to_field="id",
    )
    quantity_prescribed = models.PositiveIntegerField(db_column="quantity_prescribed")
    quantity_dispensed = models.PositiveIntegerField(default=0, db_column="quantity_dispensed")
    dosage_instructions = models.TextField(blank=True, null=True, db_column="dosage_instructions")
    duration_days = models.PositiveIntegerField(blank=True, null=True, db_column="duration_days")
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, db_column="unit_price")
    total_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, db_column="total_price")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_column="status")
    dispensed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="dispensed_by",
    )
    dispensed_date = models.DateTimeField(blank=True, null=True, db_column="dispensed_date")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")

    class Meta:
        db_table = "prescription_items"
        managed = False
        indexes = [
            models.Index(fields=["prescription"]),
            models.Index(fields=["drug"]),
        ]

    def __str__(self) -> str:
        return f"{self.prescription_id}-{self.drug_id}"

