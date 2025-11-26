from rest_framework import serializers
from .models import Supplier, Inventory, InboundTransaction, OutboundTransaction, InventoryAdjustment, InventoryAlert


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = "__all__"


class InventorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Inventory
        fields = "__all__"


class InboundTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = InboundTransaction
        fields = "__all__"


class OutboundTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = OutboundTransaction
        fields = "__all__"


class InventoryAdjustmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryAdjustment
        fields = "__all__"


class InventoryAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryAlert
        fields = "__all__"


