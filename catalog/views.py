from django.http import JsonResponse
from django.db.models import Q
from rest_framework import viewsets, permissions
from .models import DrugCategory, Drug
from .serializers import DrugCategorySerializer, DrugSerializer


def ping(request):
    return JsonResponse({"app": "catalog", "status": "ok"})


class DrugCategoryViewSet(viewsets.ModelViewSet):
    queryset = DrugCategory.objects.all().order_by("-created_at")
    serializer_class = DrugCategorySerializer
    permission_classes = [permissions.AllowAny]


class DrugViewSet(viewsets.ModelViewSet):
    serializer_class = DrugSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        queryset = Drug.objects.select_related("category").all().order_by("-created_at")
        query = self.request.query_params.get("search") or self.request.query_params.get("q")
        if query:
            like = query.strip()
            queryset = queryset.filter(
                Q(drug_name__icontains=like)
                | Q(drug_code__icontains=like)
                | Q(generic_name__icontains=like)
            )
        return queryset

from django.shortcuts import render

# Create your views here.
