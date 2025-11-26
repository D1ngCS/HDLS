from django.contrib import admin
from .models import Supplier, Inventory, InboundTransaction, OutboundTransaction, InventoryAdjustment, InventoryAlert
@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("id", "supplier_name", "supplier_code", "is_active")
    search_fields = ("supplier_name", "supplier_code")


@admin.register(Inventory)
class InventoryAdmin(admin.ModelAdmin):
    list_display = ("id", "drug", "batch_number", "quantity_in_stock", "expiry_date", "status")
    list_filter = ("status", "expiry_date")
    search_fields = ("batch_number", "drug__drug_name")


@admin.register(InboundTransaction)
class InboundTransactionAdmin(admin.ModelAdmin):
    list_display = ("id", "transaction_number", "drug", "quantity", "received_by", "received_date")
    search_fields = ("transaction_number", "drug__drug_name")


@admin.register(OutboundTransaction)
class OutboundTransactionAdmin(admin.ModelAdmin):
    list_display = ("id", "transaction_number", "drug", "quantity", "dispensed_by", "dispensed_date")
    search_fields = ("transaction_number", "drug__drug_name")


@admin.register(InventoryAdjustment)
class InventoryAdjustmentAdmin(admin.ModelAdmin):
    list_display = ("id", "drug", "batch_number", "adjustment_type", "adjustment_quantity", "adjustment_date")
    search_fields = ("drug__drug_name", "batch_number")


@admin.register(InventoryAlert)
class InventoryAlertAdmin(admin.ModelAdmin):
    list_display = ("id", "drug", "alert_type", "is_resolved", "created_at")
    list_filter = ("alert_type", "is_resolved")

# Register your models here.
