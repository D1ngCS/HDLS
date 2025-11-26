-- =====================================================
-- 医院药品库存系统数据库设计
-- Hospital Drug Library System Database Design
-- =====================================================

-- 创建数据库
CREATE DATABASE IF NOT EXISTS hospital_drug_library;
USE hospital_drug_library;

-- =====================================================
-- 1. 用户管理相关表
-- =====================================================

-- 角色表
CREATE TABLE roles (
    role_id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(50) NOT NULL UNIQUE COMMENT '角色名称',
    role_description TEXT COMMENT '角色描述',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) COMMENT '系统角色表';

-- 权限表
CREATE TABLE permissions (
    permission_id INT PRIMARY KEY AUTO_INCREMENT,
    permission_name VARCHAR(100) NOT NULL UNIQUE COMMENT '权限名称',
    permission_code VARCHAR(50) NOT NULL UNIQUE COMMENT '权限代码',
    permission_description TEXT COMMENT '权限描述',
    module VARCHAR(50) COMMENT '所属模块',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) COMMENT '系统权限表';

-- 角色权限关联表
CREATE TABLE role_permissions (
    role_id INT,
    permission_id INT,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(permission_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) COMMENT '角色权限关联表';

-- 用户表
CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE COMMENT '用户名',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
    email VARCHAR(100) UNIQUE COMMENT '邮箱',
    full_name VARCHAR(100) NOT NULL COMMENT '全名',
    phone VARCHAR(20) COMMENT '电话',
    role_id INT NOT NULL COMMENT '角色ID',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    last_login TIMESTAMP NULL COMMENT '最后登录时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(role_id)
) COMMENT '用户表';

-- 用户会话表
CREATE TABLE user_sessions (
    session_id VARCHAR(255) PRIMARY KEY,
    user_id INT NOT NULL,
    ip_address VARCHAR(45) COMMENT 'IP地址',
    user_agent TEXT COMMENT '用户代理',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) COMMENT '用户会话表';

-- =====================================================
-- 2. 药品信息管理相关表
-- =====================================================

-- 药品分类表
CREATE TABLE drug_categories (
    category_id INT PRIMARY KEY AUTO_INCREMENT,
    category_name VARCHAR(100) NOT NULL UNIQUE COMMENT '分类名称',
    category_code VARCHAR(20) UNIQUE COMMENT '分类代码',
    parent_category_id INT NULL COMMENT '父分类ID',
    description TEXT COMMENT '分类描述',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_category_id) REFERENCES drug_categories(category_id)
) COMMENT '药品分类表';

-- 供应商表
CREATE TABLE suppliers (
    supplier_id INT PRIMARY KEY AUTO_INCREMENT,
    supplier_name VARCHAR(200) NOT NULL COMMENT '供应商名称',
    supplier_code VARCHAR(50) UNIQUE COMMENT '供应商代码',
    contact_person VARCHAR(100) COMMENT '联系人',
    phone VARCHAR(20) COMMENT '电话',
    email VARCHAR(100) COMMENT '邮箱',
    address TEXT COMMENT '地址',
    license_number VARCHAR(100) COMMENT '许可证号',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) COMMENT '供应商表';

-- 药品基本信息表
CREATE TABLE drugs (
    drug_id INT PRIMARY KEY AUTO_INCREMENT,
    drug_name VARCHAR(200) NOT NULL COMMENT '药品名称',
    drug_code VARCHAR(50) UNIQUE NOT NULL COMMENT '药品代码',
    generic_name VARCHAR(200) COMMENT '通用名',
    brand_name VARCHAR(200) COMMENT '商品名',
    category_id INT NOT NULL COMMENT '分类ID',
    dosage_form VARCHAR(50) COMMENT '剂型',
    strength VARCHAR(100) COMMENT '规格',
    unit VARCHAR(20) NOT NULL COMMENT '单位',
    manufacturer VARCHAR(200) COMMENT '生产厂家',
    approval_number VARCHAR(100) COMMENT '批准文号',
    description TEXT COMMENT '药品描述',
    storage_conditions TEXT COMMENT '储存条件',
    contraindications TEXT COMMENT '禁忌症',
    side_effects TEXT COMMENT '副作用',
    price DECIMAL(10,2) COMMENT '单价',
    is_prescription BOOLEAN DEFAULT FALSE COMMENT '是否处方药',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES drug_categories(category_id)
) COMMENT '药品基本信息表';

-- 药品供应商关联表
CREATE TABLE drug_suppliers (
    drug_id INT,
    supplier_id INT,
    supplier_drug_code VARCHAR(50) COMMENT '供应商药品代码',
    supply_price DECIMAL(10,2) COMMENT '供应价格',
    minimum_order_quantity INT COMMENT '最小订购量',
    lead_time_days INT COMMENT '供货周期（天）',
    is_primary BOOLEAN DEFAULT FALSE COMMENT '是否主要供应商',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (drug_id, supplier_id),
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id) ON DELETE CASCADE,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE CASCADE
) COMMENT '药品供应商关联表';

-- =====================================================
-- 3. 库存管理相关表
-- =====================================================

-- 库存表
CREATE TABLE inventory (
    inventory_id INT PRIMARY KEY AUTO_INCREMENT,
    drug_id INT NOT NULL COMMENT '药品ID',
    batch_number VARCHAR(100) NOT NULL COMMENT '批次号',
    supplier_id INT NOT NULL COMMENT '供应商ID',
    quantity_in_stock INT NOT NULL DEFAULT 0 COMMENT '库存数量',
    unit_cost DECIMAL(10,2) COMMENT '单位成本',
    manufacturing_date DATE COMMENT '生产日期',
    expiry_date DATE NOT NULL COMMENT '过期日期',
    location VARCHAR(100) COMMENT '存放位置',
    status ENUM('active', 'expired', 'recalled', 'damaged') DEFAULT 'active' COMMENT '状态',
    minimum_stock_level INT DEFAULT 0 COMMENT '最低库存警戒线',
    maximum_stock_level INT DEFAULT 0 COMMENT '最高库存警戒线',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    UNIQUE KEY unique_batch (drug_id, batch_number, supplier_id)
) COMMENT '库存表';

-- 入库记录表
CREATE TABLE inbound_transactions (
    transaction_id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_number VARCHAR(50) UNIQUE NOT NULL COMMENT '入库单号',
    drug_id INT NOT NULL COMMENT '药品ID',
    batch_number VARCHAR(100) NOT NULL COMMENT '批次号',
    supplier_id INT NOT NULL COMMENT '供应商ID',
    quantity INT NOT NULL COMMENT '入库数量',
    unit_cost DECIMAL(10,2) NOT NULL COMMENT '单位成本',
    total_cost DECIMAL(12,2) NOT NULL COMMENT '总成本',
    manufacturing_date DATE COMMENT '生产日期',
    expiry_date DATE NOT NULL COMMENT '过期日期',
    received_by INT NOT NULL COMMENT '接收人',
    received_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '接收日期',
    purchase_order_number VARCHAR(50) COMMENT '采购订单号',
    invoice_number VARCHAR(50) COMMENT '发票号',
    notes TEXT COMMENT '备注',
    status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (received_by) REFERENCES users(user_id)
) COMMENT '入库记录表';

-- 出库记录表
CREATE TABLE outbound_transactions (
    transaction_id INT PRIMARY KEY AUTO_INCREMENT,
    transaction_number VARCHAR(50) UNIQUE NOT NULL COMMENT '出库单号',
    drug_id INT NOT NULL COMMENT '药品ID',
    batch_number VARCHAR(100) NOT NULL COMMENT '批次号',
    quantity INT NOT NULL COMMENT '出库数量',
    unit_cost DECIMAL(10,2) COMMENT '单位成本',
    total_cost DECIMAL(12,2) COMMENT '总成本',
    dispensed_to VARCHAR(100) COMMENT '发放对象',
    dispensed_by INT NOT NULL COMMENT '发放人',
    dispensed_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '发放日期',
    prescription_id INT COMMENT '处方ID',
    department VARCHAR(100) COMMENT '科室',
    reason VARCHAR(200) COMMENT '出库原因',
    notes TEXT COMMENT '备注',
    status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (dispensed_by) REFERENCES users(user_id)
) COMMENT '出库记录表';

-- 库存调整记录表
CREATE TABLE inventory_adjustments (
    adjustment_id INT PRIMARY KEY AUTO_INCREMENT,
    drug_id INT NOT NULL COMMENT '药品ID',
    batch_number VARCHAR(100) NOT NULL COMMENT '批次号',
    adjustment_type ENUM('increase', 'decrease', 'correction') NOT NULL COMMENT '调整类型',
    quantity_before INT NOT NULL COMMENT '调整前数量',
    quantity_after INT NOT NULL COMMENT '调整后数量',
    adjustment_quantity INT NOT NULL COMMENT '调整数量',
    reason VARCHAR(200) NOT NULL COMMENT '调整原因',
    adjusted_by INT NOT NULL COMMENT '调整人',
    approved_by INT COMMENT '审批人',
    adjustment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '调整日期',
    notes TEXT COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (adjusted_by) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
) COMMENT '库存调整记录表';

-- =====================================================
-- 3.1 Django 内置表（认证/会话/管理）
-- =====================================================

-- 内容类型
CREATE TABLE IF NOT EXISTS django_content_type (
    id INT PRIMARY KEY AUTO_INCREMENT,
    app_label VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    UNIQUE KEY django_content_type_app_label_model_76bd3d3b_uniq (app_label, model)
) COMMENT 'Django content types';

-- 权限
CREATE TABLE IF NOT EXISTS auth_permission (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    content_type_id INT NOT NULL,
    codename VARCHAR(100) NOT NULL,
    UNIQUE KEY auth_permission_content_type_id_codename_01ab375a_uniq (content_type_id, codename),
    FOREIGN KEY (content_type_id) REFERENCES django_content_type(id)
) COMMENT 'Django permissions';

-- 组
CREATE TABLE IF NOT EXISTS auth_group (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL UNIQUE
) COMMENT 'Django auth groups';

-- 组-权限关联
CREATE TABLE IF NOT EXISTS auth_group_permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    group_id INT NOT NULL,
    permission_id INT NOT NULL,
    UNIQUE KEY auth_group_permissions_group_id_permission_id_0cd325b0_uniq (group_id, permission_id),
    FOREIGN KEY (group_id) REFERENCES auth_group(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES auth_permission(id) ON DELETE CASCADE
) COMMENT 'Group to permission mapping';

-- 用户（Django 认证用）
CREATE TABLE IF NOT EXISTS auth_user (
    id INT PRIMARY KEY AUTO_INCREMENT,
    password VARCHAR(128) NOT NULL,
    last_login DATETIME(6) NULL,
    is_superuser BOOLEAN NOT NULL,
    username VARCHAR(150) NOT NULL UNIQUE,
    first_name VARCHAR(150) NOT NULL DEFAULT '',
    last_name VARCHAR(150) NOT NULL DEFAULT '',
    email VARCHAR(254) NOT NULL DEFAULT '',
    is_staff BOOLEAN NOT NULL,
    is_active BOOLEAN NOT NULL,
    date_joined DATETIME(6) NOT NULL
) COMMENT 'Django auth users';

-- 用户-组关联
CREATE TABLE IF NOT EXISTS auth_user_groups (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    group_id INT NOT NULL,
    UNIQUE KEY auth_user_groups_user_id_group_id_94350c0c_uniq (user_id, group_id),
    FOREIGN KEY (user_id) REFERENCES auth_user(id) ON DELETE CASCADE,
    FOREIGN KEY (group_id) REFERENCES auth_group(id) ON DELETE CASCADE
) COMMENT 'User to group mapping';

-- 用户-权限关联
CREATE TABLE IF NOT EXISTS auth_user_user_permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    permission_id INT NOT NULL,
    UNIQUE KEY auth_user_user_permissions_user_id_permission_id_14a6b632_uniq (user_id, permission_id),
    FOREIGN KEY (user_id) REFERENCES auth_user(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES auth_permission(id) ON DELETE CASCADE
) COMMENT 'User to permission mapping';

-- 管理日志
CREATE TABLE IF NOT EXISTS django_admin_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    action_time DATETIME(6) NOT NULL,
    object_id LONGTEXT NULL,
    object_repr VARCHAR(200) NOT NULL,
    action_flag SMALLINT UNSIGNED NOT NULL,
    change_message LONGTEXT NOT NULL,
    content_type_id INT NULL,
    user_id INT NOT NULL,
    KEY django_admin_log_content_type_id_c4bce8eb (content_type_id),
    KEY django_admin_log_user_id_c564eba6 (user_id),
    CONSTRAINT django_admin_log_chk_1 CHECK (action_flag >= 0),
    FOREIGN KEY (content_type_id) REFERENCES django_content_type(id),
    FOREIGN KEY (user_id) REFERENCES auth_user(id)
) COMMENT 'Django admin log';

-- 会话
CREATE TABLE IF NOT EXISTS django_session (
    session_key VARCHAR(40) PRIMARY KEY,
    session_data LONGTEXT NOT NULL,
    expire_date DATETIME(6) NOT NULL,
    KEY django_session_expire_date_a5c62663 (expire_date)
) COMMENT 'Django sessions';

-- 可选：迁移记录表（若后续使用 Django 迁移）
CREATE TABLE IF NOT EXISTS django_migrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    app VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    applied DATETIME(6) NOT NULL,
    UNIQUE KEY django_migrations_app_name (app, name)
) COMMENT 'Django migrations history';

-- =====================================================
-- 4. 处方管理相关表
-- =====================================================

-- 患者表
CREATE TABLE patients (
    patient_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_number VARCHAR(50) UNIQUE NOT NULL COMMENT '患者编号',
    full_name VARCHAR(100) NOT NULL COMMENT '姓名',
    date_of_birth DATE COMMENT '出生日期',
    gender ENUM('M', 'F', 'Other') COMMENT '性别',
    phone VARCHAR(20) COMMENT '电话',
    email VARCHAR(100) COMMENT '邮箱',
    address TEXT COMMENT '地址',
    insurance_number VARCHAR(100) COMMENT '保险号',
    emergency_contact VARCHAR(100) COMMENT '紧急联系人',
    emergency_phone VARCHAR(20) COMMENT '紧急联系电话',
    allergies TEXT COMMENT '过敏史',
    medical_history TEXT COMMENT '病史',
    portal_user_id INT UNIQUE COMMENT '关联的门户用户ID',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (portal_user_id) REFERENCES auth_user(id) ON DELETE SET NULL
) COMMENT '患者表';

-- 医生表
CREATE TABLE doctors (
    doctor_id INT PRIMARY KEY AUTO_INCREMENT,
    doctor_number VARCHAR(50) UNIQUE NOT NULL COMMENT '医生编号',
    full_name VARCHAR(100) NOT NULL COMMENT '姓名',
    specialization VARCHAR(100) COMMENT '专业',
    department VARCHAR(100) COMMENT '科室',
    phone VARCHAR(20) COMMENT '电话',
    email VARCHAR(100) COMMENT '邮箱',
    license_number VARCHAR(100) COMMENT '执业证号',
    portal_user_id INT UNIQUE COMMENT '关联的门户用户ID',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (portal_user_id) REFERENCES auth_user(id) ON DELETE SET NULL
) COMMENT '医生表';

-- 处方表
CREATE TABLE prescriptions (
    prescription_id INT PRIMARY KEY AUTO_INCREMENT,
    prescription_number VARCHAR(50) UNIQUE NOT NULL COMMENT '处方号',
    patient_id INT NOT NULL COMMENT '患者ID',
    doctor_id INT NOT NULL COMMENT '医生ID',
    prescription_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '开方日期',
    diagnosis TEXT COMMENT '诊断',
    status ENUM('pending', 'partially_filled', 'filled', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    total_amount DECIMAL(10,2) COMMENT '总金额',
    notes TEXT COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
) COMMENT '处方表';

-- 处方明细表
CREATE TABLE prescription_items (
    item_id INT PRIMARY KEY AUTO_INCREMENT,
    prescription_id INT NOT NULL COMMENT '处方ID',
    drug_id INT NOT NULL COMMENT '药品ID',
    quantity_prescribed INT NOT NULL COMMENT '开方数量',
    quantity_dispensed INT DEFAULT 0 COMMENT '已发放数量',
    dosage_instructions TEXT COMMENT '用法用量',
    duration_days INT COMMENT '用药天数',
    unit_price DECIMAL(10,2) COMMENT '单价',
    total_price DECIMAL(10,2) COMMENT '总价',
    status ENUM('pending', 'dispensed', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    dispensed_by INT COMMENT '发放人',
    dispensed_date TIMESTAMP NULL COMMENT '发放日期',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(prescription_id) ON DELETE CASCADE,
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (dispensed_by) REFERENCES users(user_id)
) COMMENT '处方明细表';

-- =====================================================
-- 5. 系统日志和审计相关表
-- =====================================================

-- 系统操作日志表
CREATE TABLE audit_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT COMMENT '用户ID',
    action VARCHAR(100) NOT NULL COMMENT '操作动作',
    table_name VARCHAR(50) COMMENT '表名',
    record_id INT COMMENT '记录ID',
    old_values JSON COMMENT '旧值',
    new_values JSON COMMENT '新值',
    ip_address VARCHAR(45) COMMENT 'IP地址',
    user_agent TEXT COMMENT '用户代理',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
    FOREIGN KEY (user_id) REFERENCES users(user_id)
) COMMENT '系统操作日志表';

-- 登录日志表
CREATE TABLE login_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT COMMENT '用户ID',
    username VARCHAR(50) COMMENT '用户名',
    login_status ENUM('success', 'failed') NOT NULL COMMENT '登录状态',
    ip_address VARCHAR(45) COMMENT 'IP地址',
    user_agent TEXT COMMENT '用户代理',
    failure_reason VARCHAR(200) COMMENT '失败原因',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '登录时间',
    FOREIGN KEY (user_id) REFERENCES users(user_id)
) COMMENT '登录日志表';

-- 库存警报表
CREATE TABLE inventory_alerts (
    alert_id INT PRIMARY KEY AUTO_INCREMENT,
    drug_id INT NOT NULL COMMENT '药品ID',
    alert_type ENUM('low_stock', 'expiry_warning', 'expired', 'out_of_stock') NOT NULL COMMENT '警报类型',
    current_quantity INT COMMENT '当前数量',
    threshold_quantity INT COMMENT '阈值数量',
    expiry_date DATE COMMENT '过期日期',
    days_to_expiry INT COMMENT '距离过期天数',
    alert_message TEXT COMMENT '警报消息',
    is_resolved BOOLEAN DEFAULT FALSE COMMENT '是否已解决',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL COMMENT '解决时间',
    resolved_by INT COMMENT '解决人',
    FOREIGN KEY (drug_id) REFERENCES drugs(drug_id),
    FOREIGN KEY (resolved_by) REFERENCES users(user_id)
) COMMENT '库存警报表';

-- =====================================================
-- 6. 创建索引以提高查询性能
-- =====================================================

-- 用户表索引
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role_id ON users(role_id);

-- 患者索引
CREATE INDEX idx_patients_portal_user ON patients(portal_user_id);
CREATE INDEX idx_patients_full_name ON patients(full_name);

-- 医生索引
CREATE INDEX idx_doctors_portal_user ON doctors(portal_user_id);
CREATE INDEX idx_doctors_full_name ON doctors(full_name);

-- 药品表索引
CREATE INDEX idx_drugs_drug_code ON drugs(drug_code);
CREATE INDEX idx_drugs_category_id ON drugs(category_id);
CREATE INDEX idx_drugs_name ON drugs(drug_name);

-- 库存表索引
CREATE INDEX idx_inventory_drug_id ON inventory(drug_id);
CREATE INDEX idx_inventory_batch_number ON inventory(batch_number);
CREATE INDEX idx_inventory_expiry_date ON inventory(expiry_date);
CREATE INDEX idx_inventory_status ON inventory(status);

-- 处方表索引
CREATE INDEX idx_prescriptions_patient_id ON prescriptions(patient_id);
CREATE INDEX idx_prescriptions_doctor_id ON prescriptions(doctor_id);
CREATE INDEX idx_prescriptions_date ON prescriptions(prescription_date);
CREATE INDEX idx_prescriptions_status ON prescriptions(status);

-- 交易记录索引
CREATE INDEX idx_inbound_drug_id ON inbound_transactions(drug_id);
CREATE INDEX idx_inbound_date ON inbound_transactions(received_date);
CREATE INDEX idx_outbound_drug_id ON outbound_transactions(drug_id);
CREATE INDEX idx_outbound_date ON outbound_transactions(dispensed_date);

-- 日志表索引
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_login_logs_user_id ON login_logs(user_id);
CREATE INDEX idx_login_logs_timestamp ON login_logs(timestamp);

-- =====================================================
-- 8. 创建视图以简化常用查询
-- =====================================================

-- 库存概览视图
CREATE VIEW inventory_overview AS
SELECT 
    d.drug_id,
    d.drug_name,
    d.drug_code,
    dc.category_name,
    SUM(i.quantity_in_stock) as total_quantity,
    MIN(i.expiry_date) as earliest_expiry,
    COUNT(DISTINCT i.batch_number) as batch_count,
    d.price,
    SUM(i.quantity_in_stock * i.unit_cost) as total_value
FROM drugs d
LEFT JOIN inventory i ON d.drug_id = i.drug_id AND i.status = 'active'
LEFT JOIN drug_categories dc ON d.category_id = dc.category_id
WHERE d.is_active = TRUE
GROUP BY d.drug_id, d.drug_name, d.drug_code, dc.category_name, d.price;

-- 即将过期药品视图
CREATE VIEW expiring_drugs AS
SELECT 
    i.inventory_id,
    d.drug_name,
    d.drug_code,
    i.batch_number,
    i.quantity_in_stock,
    i.expiry_date,
    DATEDIFF(i.expiry_date, CURDATE()) as days_to_expiry,
    s.supplier_name
FROM inventory i
JOIN drugs d ON i.drug_id = d.drug_id
JOIN suppliers s ON i.supplier_id = s.supplier_id
WHERE i.status = 'active' 
    AND i.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)
    AND i.quantity_in_stock > 0
ORDER BY i.expiry_date ASC;

-- 低库存警报视图
CREATE VIEW low_stock_alerts AS
SELECT 
    d.drug_id,
    d.drug_name,
    d.drug_code,
    SUM(i.quantity_in_stock) as current_stock,
    MIN(i.minimum_stock_level) as min_stock_level,
    dc.category_name
FROM drugs d
LEFT JOIN inventory i ON d.drug_id = i.drug_id AND i.status = 'active'
LEFT JOIN drug_categories dc ON d.category_id = dc.category_id
WHERE d.is_active = TRUE
GROUP BY d.drug_id, d.drug_name, d.drug_code, dc.category_name
HAVING current_stock <= min_stock_level OR current_stock IS NULL;

-- =====================================================
-- 数据库创建完成
-- =====================================================