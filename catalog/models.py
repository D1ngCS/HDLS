from django.db import models


class DrugCategory(models.Model):
    # Map primary key to existing column name while保持API字段名为 id
    id = models.AutoField(primary_key=True, db_column='category_id')
    category_name = models.CharField(max_length=100)
    category_code = models.CharField(max_length=20, unique=True, blank=True, null=True)
    parent = models.ForeignKey(
        'self', related_name='children', on_delete=models.SET_NULL, blank=True, null=True,
        db_column='parent_category_id', to_field='id'
    )
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Drug Category'
        verbose_name_plural = 'Drug Categories'
        db_table = 'drug_categories'
        managed = False
        indexes = [
            models.Index(fields=["category_name"]),
            models.Index(fields=["category_code"]),
        ]

    def __str__(self) -> str:
        return self.category_name


class Drug(models.Model):
    # Map primary key to existing column name while保持API字段名为 id
    id = models.AutoField(primary_key=True, db_column='drug_id')
    drug_name = models.CharField(max_length=200)
    drug_code = models.CharField(max_length=50, unique=True)
    generic_name = models.CharField(max_length=200, blank=True, null=True)
    brand_name = models.CharField(max_length=200, blank=True, null=True)
    category = models.ForeignKey(
        DrugCategory, on_delete=models.PROTECT, related_name='drugs',
        db_column='category_id', to_field='id'
    )
    dosage_form = models.CharField(max_length=50, blank=True, null=True)
    strength = models.CharField(max_length=100, blank=True, null=True)
    unit = models.CharField(max_length=20)
    manufacturer = models.CharField(max_length=200, blank=True, null=True)
    approval_number = models.CharField(max_length=100, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    storage_conditions = models.TextField(blank=True, null=True)
    contraindications = models.TextField(blank=True, null=True)
    side_effects = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    is_prescription = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Drug'
        verbose_name_plural = 'Drugs'
        db_table = 'drugs'
        managed = False
        indexes = [
            models.Index(fields=["drug_name"]),
            models.Index(fields=["drug_code"]),
        ]

    def __str__(self) -> str:
        return self.drug_name
