from django.db import models
from django.utils import timezone


class Supplier(models.Model):
    id = models.AutoField(primary_key=True, db_column="supplier_id")
    supplier_name = models.CharField(max_length=200, db_column="supplier_name")
    supplier_code = models.CharField(max_length=50, unique=True, blank=True, null=True, db_column="supplier_code")
    contact_person = models.CharField(max_length=100, blank=True, null=True, db_column="contact_person")
    phone = models.CharField(max_length=20, blank=True, null=True, db_column="phone")
    email = models.EmailField(blank=True, null=True, db_column="email")
    address = models.TextField(blank=True, null=True, db_column="address")
    license_number = models.CharField(max_length=100, blank=True, null=True, db_column="license_number")
    is_active = models.BooleanField(default=True, db_column="is_active")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    updated_at = models.DateTimeField(auto_now=True, db_column="updated_at")

    class Meta:
        db_table = "suppliers"
        managed = False
        indexes = [
            models.Index(fields=["supplier_name"]),
            models.Index(fields=["supplier_code"]),
        ]

    def __str__(self) -> str:
        return self.supplier_name


class Inventory(models.Model):
    STATUS_CHOICES = (
        ("active", "active"),
        ("expired", "expired"),
        ("recalled", "recalled"),
        ("damaged", "damaged"),
    )

    id = models.AutoField(primary_key=True, db_column="inventory_id")
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.PROTECT,
        db_column="drug_id",
        to_field="id",
        related_name="inventory_batches",
    )
    batch_number = models.CharField(max_length=100, db_column="batch_number")
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.PROTECT,
        db_column="supplier_id",
        related_name="inventory_batches",
    )
    quantity_in_stock = models.PositiveIntegerField(default=0, db_column="quantity_in_stock")
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, db_column="unit_cost")
    manufacturing_date = models.DateField(blank=True, null=True, db_column="manufacturing_date")
    expiry_date = models.DateField(db_column="expiry_date")
    location = models.CharField(max_length=100, blank=True, null=True, db_column="location")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active", db_column="status")
    minimum_stock_level = models.PositiveIntegerField(default=0, db_column="minimum_stock_level")
    maximum_stock_level = models.PositiveIntegerField(default=0, db_column="maximum_stock_level")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    updated_at = models.DateTimeField(auto_now=True, db_column="updated_at")

    class Meta:
        db_table = "inventory"
        managed = False
        unique_together = ("drug", "batch_number", "supplier")
        indexes = [
            models.Index(fields=["drug", "status", "expiry_date"]),
        ]

    def __str__(self) -> str:
        return f"{self.drug_id}-{self.batch_number} ({self.quantity_in_stock})"

    @property
    def is_expired(self) -> bool:
        return bool(self.expiry_date and self.expiry_date < timezone.now().date())


class InboundTransaction(models.Model):
    id = models.AutoField(primary_key=True, db_column="transaction_id")
    transaction_number = models.CharField(max_length=50, unique=True, db_column="transaction_number")
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.PROTECT,
        db_column="drug_id",
        to_field="id",
    )
    batch_number = models.CharField(max_length=100, db_column="batch_number")
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.PROTECT,
        db_column="supplier_id",
    )
    quantity = models.PositiveIntegerField(db_column="quantity")
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, db_column="unit_cost")
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, db_column="total_cost")
    manufacturing_date = models.DateField(blank=True, null=True, db_column="manufacturing_date")
    expiry_date = models.DateField(db_column="expiry_date")
    received_by = models.ForeignKey(
        "auth.User",
        on_delete=models.PROTECT,
        db_column="received_by",
    )
    received_date = models.DateTimeField(default=timezone.now, db_column="received_date")
    purchase_order_number = models.CharField(max_length=50, blank=True, null=True, db_column="purchase_order_number")
    invoice_number = models.CharField(max_length=50, blank=True, null=True, db_column="invoice_number")
    notes = models.TextField(blank=True, null=True, db_column="notes")
    status = models.CharField(max_length=20, default="pending", db_column="status")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")

    class Meta:
        db_table = "inbound_transactions"
        managed = False
        indexes = [
            models.Index(fields=["drug"]),
            models.Index(fields=["supplier"]),
            models.Index(fields=["transaction_number"]),
        ]


class OutboundTransaction(models.Model):
    id = models.AutoField(primary_key=True, db_column="transaction_id")
    transaction_number = models.CharField(max_length=50, unique=True, db_column="transaction_number")
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.PROTECT,
        db_column="drug_id",
        to_field="id",
    )
    batch_number = models.CharField(max_length=100, db_column="batch_number")
    quantity = models.PositiveIntegerField(db_column="quantity")
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, db_column="unit_cost")
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True, db_column="total_cost")
    dispensed_to = models.CharField(max_length=100, blank=True, null=True, db_column="dispensed_to")
    dispensed_by = models.ForeignKey(
        "auth.User",
        on_delete=models.PROTECT,
        db_column="dispensed_by",
    )
    dispensed_date = models.DateTimeField(default=timezone.now, db_column="dispensed_date")
    prescription = models.ForeignKey(
        "prescriptions.Prescription",
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="prescription_id",
    )
    department = models.CharField(max_length=100, blank=True, null=True, db_column="department")
    reason = models.CharField(max_length=200, blank=True, null=True, db_column="reason")
    notes = models.TextField(blank=True, null=True, db_column="notes")
    status = models.CharField(max_length=20, default="pending", db_column="status")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")

    class Meta:
        db_table = "outbound_transactions"
        managed = False
        indexes = [
            models.Index(fields=["drug"]),
            models.Index(fields=["dispensed_by"]),
            models.Index(fields=["transaction_number"]),
        ]


class InventoryAdjustment(models.Model):
    ADJ_TYPES = (
        ("increase", "increase"),
        ("decrease", "decrease"),
        ("correction", "correction"),
    )

    id = models.AutoField(primary_key=True, db_column="adjustment_id")
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.PROTECT,
        db_column="drug_id",
        to_field="id",
    )
    batch_number = models.CharField(max_length=100, db_column="batch_number")
    adjustment_type = models.CharField(max_length=20, choices=ADJ_TYPES, db_column="adjustment_type")
    quantity_before = models.IntegerField(db_column="quantity_before")
    quantity_after = models.IntegerField(db_column="quantity_after")
    adjustment_quantity = models.IntegerField(db_column="adjustment_quantity")
    reason = models.CharField(max_length=200, db_column="reason")
    adjusted_by = models.ForeignKey(
        "auth.User",
        on_delete=models.PROTECT,
        related_name="adjusted_inventory",
        db_column="adjusted_by",
    )
    approved_by = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="approved_inventory",
        db_column="approved_by",
    )
    adjustment_date = models.DateTimeField(default=timezone.now, db_column="adjustment_date")
    notes = models.TextField(blank=True, null=True, db_column="notes")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")

    class Meta:
        db_table = "inventory_adjustments"
        managed = False
        indexes = [
            models.Index(fields=["drug"]),
            models.Index(fields=["adjustment_type"]),
        ]


class InventoryAlert(models.Model):
    ALERT_TYPES = (
        ("low_stock", "low_stock"),
        ("expiry_warning", "expiry_warning"),
        ("expired", "expired"),
        ("out_of_stock", "out_of_stock"),
    )

    id = models.AutoField(primary_key=True, db_column="alert_id")
    drug = models.ForeignKey(
        "catalog.Drug",
        on_delete=models.CASCADE,
        db_column="drug_id",
        to_field="id",
    )
    alert_type = models.CharField(max_length=20, choices=ALERT_TYPES, db_column="alert_type")
    current_quantity = models.IntegerField(blank=True, null=True, db_column="current_quantity")
    threshold_quantity = models.IntegerField(blank=True, null=True, db_column="threshold_quantity")
    expiry_date = models.DateField(blank=True, null=True, db_column="expiry_date")
    days_to_expiry = models.IntegerField(blank=True, null=True, db_column="days_to_expiry")
    alert_message = models.TextField(blank=True, null=True, db_column="alert_message")
    is_resolved = models.BooleanField(default=False, db_column="is_resolved")
    created_at = models.DateTimeField(auto_now_add=True, db_column="created_at")
    resolved_at = models.DateTimeField(blank=True, null=True, db_column="resolved_at")
    resolved_by = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="resolved_by",
    )

    class Meta:
        db_table = "inventory_alerts"
        managed = False
        indexes = [
            models.Index(fields=["alert_type"]),
            models.Index(fields=["is_resolved"]),
        ]
