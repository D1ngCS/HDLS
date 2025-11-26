from django.contrib import admin
from .models import DrugCategory, Drug


@admin.register(DrugCategory)
class DrugCategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "category_name", "category_code", "is_active", "created_at")
    search_fields = ("category_name", "category_code")
    list_filter = ("is_active",)


@admin.register(Drug)
class DrugAdmin(admin.ModelAdmin):
    list_display = ("id", "drug_name", "drug_code", "category", "unit", "is_prescription", "is_active")
    search_fields = ("drug_name", "drug_code", "generic_name", "brand_name")
    list_filter = ("is_prescription", "is_active", "category")
