from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("id", "action", "table_name", "record_id", "user", "timestamp")
    search_fields = ("action", "table_name", "user__username")

# Register your models here.
