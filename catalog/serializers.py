from rest_framework import serializers
from .models import DrugCategory, Drug


class DrugCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = DrugCategory
        fields = "__all__"


class DrugSerializer(serializers.ModelSerializer):
    category = DrugCategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=DrugCategory.objects.all(), write_only=True, source="category"
    )

    class Meta:
        model = Drug
        fields = (
            "id",
            "drug_name",
            "drug_code",
            "generic_name",
            "brand_name",
            "category",
            "category_id",
            "dosage_form",
            "strength",
            "unit",
            "manufacturer",
            "approval_number",
            "description",
            "storage_conditions",
            "contraindications",
            "side_effects",
            "price",
            "is_prescription",
            "is_active",
            "created_at",
            "updated_at",
        )
