from django.db import models
from django.utils import timezone


class AuditLog(models.Model):
    id = models.AutoField(primary_key=True, db_column="log_id")
    user = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        db_column="user_id",
    )
    action = models.CharField(max_length=100, db_column="action")
    table_name = models.CharField(max_length=50, blank=True, null=True, db_column="table_name")
    record_id = models.IntegerField(blank=True, null=True, db_column="record_id")
    old_values = models.JSONField(blank=True, null=True, db_column="old_values")
    new_values = models.JSONField(blank=True, null=True, db_column="new_values")
    ip_address = models.CharField(max_length=45, blank=True, null=True, db_column="ip_address")
    user_agent = models.TextField(blank=True, null=True, db_column="user_agent")
    timestamp = models.DateTimeField(default=timezone.now, db_column="timestamp")

    class Meta:
        db_table = "audit_logs"
        managed = False
        indexes = [
            models.Index(fields=["action"]),
            models.Index(fields=["table_name"]),
            models.Index(fields=["timestamp"]),
        ]
