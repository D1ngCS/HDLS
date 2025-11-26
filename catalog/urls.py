from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ping, DrugCategoryViewSet, DrugViewSet

router = DefaultRouter()
router.register(r"categories", DrugCategoryViewSet, basename="drugcategory")
router.register(r"drugs", DrugViewSet, basename="drug")

urlpatterns = [
    path("ping/", ping, name="catalog-ping"),
    path("", include(router.urls)),
]


