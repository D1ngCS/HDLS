from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ping,
    SupplierViewSet,
    InventoryViewSet,
    InboundTransactionViewSet,
    OutboundTransactionViewSet,
    InventoryAdjustmentViewSet,
    InventoryAlertViewSet,
)

router = DefaultRouter()
router.register(r"suppliers", SupplierViewSet, basename="supplier")
router.register(r"batches", InventoryViewSet, basename="inventory")
router.register(r"inbound", InboundTransactionViewSet, basename="inbound")
router.register(r"outbound", OutboundTransactionViewSet, basename="outbound")
router.register(r"adjustments", InventoryAdjustmentViewSet, basename="adjustment")
router.register(r"alerts", InventoryAlertViewSet, basename="alerts")

urlpatterns = [
    path("ping/", ping, name="inventory-ping"),
    path("", include(router.urls)),
]


