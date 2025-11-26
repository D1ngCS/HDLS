-- =====================================================
-- Hospital Drug Library System - Seed Data
-- 初始化测试数据（账号密码均为 123456）
-- =====================================================

USE hospital_drug_library;

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE auth_user_user_permissions;
TRUNCATE TABLE auth_user_groups;
TRUNCATE TABLE auth_group_permissions;
TRUNCATE TABLE auth_user;
TRUNCATE TABLE auth_group;

TRUNCATE TABLE prescription_items;
TRUNCATE TABLE prescriptions;
TRUNCATE TABLE patients;
TRUNCATE TABLE doctors;
TRUNCATE TABLE outbound_transactions;
TRUNCATE TABLE inbound_transactions;
TRUNCATE TABLE inventory;
TRUNCATE TABLE inventory_alerts;
TRUNCATE TABLE drug_suppliers;
TRUNCATE TABLE drugs;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE drug_categories;

TRUNCATE TABLE login_logs;
TRUNCATE TABLE audit_logs;

TRUNCATE TABLE role_permissions;
TRUNCATE TABLE permissions;
TRUNCATE TABLE users;
TRUNCATE TABLE roles;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------
-- 角色与权限
-- -----------------------------------------------------
INSERT INTO roles (role_name, role_description) VALUES
('Administrator', '系统管理员，拥有所有权限 / System administrator with full privileges'),
('Doctor', '医生，可以开处方 / Doctor, allowed to create prescriptions'),
('Pharmacist', '药剂师，可以查看处方和发药 / Pharmacist, handles dispense and inventory adjustments'),
('Patient', '患者，可以查看自己的处方和药品信息 / Patient, can review own prescriptions and eligible drugs');

INSERT INTO permissions (permission_name, permission_code, permission_description, module) VALUES
('用户管理 / User Admin', 'USER_MANAGE', '管理系统用户 / Manage system users', 'user'),
('药品管理 / Drug Admin', 'DRUG_MANAGE', '管理药品信息 / Maintain drug catalog', 'drug'),
('库存管理 / Inventory Admin', 'INVENTORY_MANAGE', '管理库存 / Control inbound, outbound, adjustments', 'inventory'),
('处方管理 / Prescription Admin', 'PRESCRIPTION_MANAGE', '管理处方 / Full prescription lifecycle', 'prescription'),
('查看报表 / Reports', 'REPORT_VIEW', '查看各种报表 / View dashboards and exports', 'report'),
('系统设置 / System Config', 'SYSTEM_CONFIG', '系统配置管理 / Configure system policies', 'system'),
('开处方 / Create Rx', 'PRESCRIPTION_CREATE', '创建处方 / Doctor issues prescriptions', 'prescription'),
('发药 / Dispense', 'DRUG_DISPENSE', '发放药品 / Pharmacist dispense workflow', 'pharmacy'),
('查看处方 / View Rx', 'PRESCRIPTION_VIEW', '查看处方信息 / Read-only prescription view', 'prescription'),
('查看药品 / View Drug', 'DRUG_VIEW', '查看药品信息 / Browse drug catalog', 'drug');

INSERT INTO role_permissions (role_id, permission_id) VALUES
(1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7), (1, 8), (1, 9), (1, 10),
(2, 7), (2, 9), (2, 10),
(3, 8), (3, 9), (3, 10), (3, 3),
(4, 9), (4, 10);

-- bcrypt for 123456 -> $2b$12$.LYbuujS6xIeFbS5WbB6V.4QTxwTJUUSZPWu8buLddiLObXqoLDYO
INSERT INTO users (username, password_hash, email, full_name, phone, role_id, is_active)
VALUES
('admin', '$2b$12$.LYbuujS6xIeFbS5WbB6V.4QTxwTJUUSZPWu8buLddiLObXqoLDYO', 'admin@hospital.com', '系统管理员 / System Admin', '13800000001', 1, TRUE),
('doctor_test', '$2b$12$.LYbuujS6xIeFbS5WbB6V.4QTxwTJUUSZPWu8buLddiLObXqoLDYO', 'doctor@hospital.com', '测试医生 / Demo Doctor', '13800000002', 2, TRUE),
('pharmacist_test', '$2b$12$.LYbuujS6xIeFbS5WbB6V.4QTxwTJUUSZPWu8buLddiLObXqoLDYO', 'pharmacist@hospital.com', '测试药剂师 / Demo Pharmacist', '13800000003', 3, TRUE),
('patient_test', '$2b$12$.LYbuujS6xIeFbS5WbB6V.4QTxwTJUUSZPWu8buLddiLObXqoLDYO', 'patient@hospital.com', '测试患者 / Demo Patient', '13800000004', 4, TRUE);

-- -----------------------------------------------------
-- Django 认证账户
-- -----------------------------------------------------
INSERT INTO auth_group (id, name) VALUES
(1, 'Admin'),
(2, 'Doctor'),
(3, 'Pharmacist'),
(4, 'Patient');

-- PBKDF2 hash for 123456
INSERT INTO auth_user (id, password, last_login, is_superuser, username, first_name, last_name, email, is_staff, is_active, date_joined) VALUES
(1, 'pbkdf2_sha256$1000000$ZMqtsOtSthMkeOWysbhZos$V0iIDyVYY40M8XLatPSiNz2ERYOi9ccBjTh2AsQcufI=', NULL, 1, 'admin', 'System', 'Admin', 'admin@hospital.com', 1, 1, NOW()),
(2, 'pbkdf2_sha256$1000000$ZMqtsOtSthMkeOWysbhZos$V0iIDyVYY40M8XLatPSiNz2ERYOi9ccBjTh2AsQcufI=', NULL, 0, 'doctor_test', 'Test', 'Doctor', 'doctor@hospital.com', 0, 1, NOW()),
(3, 'pbkdf2_sha256$1000000$ZMqtsOtSthMkeOWysbhZos$V0iIDyVYY40M8XLatPSiNz2ERYOi9ccBjTh2AsQcufI=', NULL, 0, 'pharmacist_test', 'Test', 'Pharmacist', 'pharmacist@hospital.com', 0, 1, NOW()),
(4, 'pbkdf2_sha256$1000000$ZMqtsOtSthMkeOWysbhZos$V0iIDyVYY40M8XLatPSiNz2ERYOi9ccBjTh2AsQcufI=', NULL, 0, 'patient_test', 'Test', 'Patient', 'patient@hospital.com', 0, 1, NOW());

INSERT INTO auth_user_groups (user_id, group_id) VALUES
(1, 1),
(2, 2),
(3, 3),
(4, 4);

-- -----------------------------------------------------
-- 药品基础数据
-- -----------------------------------------------------
INSERT INTO drug_categories (category_name, category_code, description) VALUES
('抗生素 / Antibiotic', 'ANTIBIOTIC', '用于治疗细菌感染的药物 / Treats bacterial infections'),
('止痛药 / Painkiller', 'PAINKILLER', '用于缓解疼痛的药物 / Analgesic for pain relief'),
('心血管药物 / Cardiovascular', 'CARDIO', '用于治疗心血管疾病的药物 / Cardio care medications'),
('消化系统药物 / Digestive', 'DIGEST', '用于治疗消化系统疾病的药物 / Digestive tract support'),
('呼吸系统药物 / Respiratory', 'RESP', '用于治疗呼吸系统疾病的药物 / Respiratory relief therapies');

INSERT INTO suppliers (supplier_name, supplier_code, contact_person, phone, email, address, license_number) VALUES
('阳光医药有限公司 / Sunshine Pharma', 'SUP-001', '张伟 / Zhang Wei', '021-88880001', 'sunshine@supplier.com', '上海市浦东新区世纪大道100号 / 100 Century Ave, Shanghai', 'LIC-001'),
('康健医药贸易 / HealthyLife Trading', 'SUP-002', '李娜 / Li Na', '010-66660002', 'healthylife@supplier.com', '北京市朝阳区建国路200号 / 200 Jianguo Rd, Beijing', 'LIC-002');

INSERT INTO drugs (drug_name, drug_code, category_id, generic_name, unit, dosage_form, strength, manufacturer, price, is_prescription) VALUES
('阿莫西林胶囊 / Amoxicillin Capsules', 'DRUG-001', 1, 'Amoxicillin', '盒 / box', '胶囊 / capsule', '0.5g*24粒', '华仁药业 / Huaren Pharma', 26.50, TRUE),
('布洛芬片 / Ibuprofen Tablets', 'DRUG-002', 2, 'Ibuprofen', '瓶 / bottle', '片剂 / tablet', '0.2g*100片', '上海新亚药业 / Shanghai Xinya', 18.90, FALSE),
('阿托伐他汀钙片 / Atorvastatin Tablets', 'DRUG-003', 3, 'Atorvastatin', '盒 / box', '片剂 / tablet', '20mg*7片', '辉瑞制药 / Pfizer', 45.00, TRUE),
('奥美拉唑肠溶胶囊 / Omeprazole Capsules', 'DRUG-004', 4, 'Omeprazole', '盒 / box', '胶囊 / capsule', '20mg*14粒', '阿斯利康 / AstraZeneca', 32.80, TRUE),
('沙丁胺醇吸入气雾剂 / Salbutamol Inhaler', 'DRUG-005', 5, 'Salbutamol', '支 / canister', '气雾剂 / aerosol', '100μg*200揿', '葛兰素史克 / GSK', 68.00, TRUE);

INSERT INTO drug_suppliers (drug_id, supplier_id, supplier_drug_code, supply_price, minimum_order_quantity, lead_time_days, is_primary) VALUES
(1, 1, 'AMO-001', 18.50, 50, 5, TRUE),
(1, 2, 'AMOX-002', 18.80, 40, 7, FALSE),
(2, 1, 'IBU-001', 12.30, 30, 4, TRUE),
(3, 2, 'ATOR-001', 30.00, 20, 6, TRUE),
(4, 1, 'OMEP-001', 21.50, 25, 5, TRUE),
(5, 2, 'SALB-001', 50.00, 15, 8, TRUE);

INSERT INTO inventory (drug_id, batch_number, supplier_id, quantity_in_stock, unit_cost, manufacturing_date, expiry_date, status, minimum_stock_level) VALUES
(1, 'AMO202501', 1, 240, 18.50, '2024-11-01', '2026-10-31', 'active', 60),
(2, 'IBU202502', 1, 150, 12.30, '2024-09-15', '2026-09-14', 'active', 40),
(3, 'ATO202503', 2, 90, 30.00, '2024-08-20', '2026-08-19', 'active', 30),
(4, 'OME202504', 1, 120, 21.50, '2024-12-05', '2026-12-04', 'active', 30),
(5, 'SAL202505', 2, 60, 50.00, '2024-07-10', '2026-07-09', 'active', 20);

INSERT INTO inbound_transactions (transaction_number, drug_id, batch_number, supplier_id, quantity, unit_cost, total_cost, manufacturing_date, expiry_date, received_by, status) VALUES
('IN-20250101-001', 1, 'AMO202501', 1, 240, 18.50, 4440.00, '2024-11-01', '2026-10-31', 1, 'completed'),
('IN-20250101-002', 2, 'IBU202502', 1, 150, 12.30, 1845.00, '2024-09-15', '2026-09-14', 1, 'completed'),
('IN-20250102-001', 3, 'ATO202503', 2, 90, 30.00, 2700.00, '2024-08-20', '2026-08-19', 1, 'completed'),
('IN-20250102-002', 4, 'OME202504', 1, 120, 21.50, 2580.00, '2024-12-05', '2026-12-04', 1, 'completed'),
('IN-20250103-001', 5, 'SAL202505', 2, 60, 50.00, 3000.00, '2024-07-10', '2026-07-09', 1, 'completed');

INSERT INTO outbound_transactions (transaction_number, drug_id, batch_number, quantity, unit_cost, total_cost, dispensed_to, dispensed_by, dispensed_date, reason, status) VALUES
('OUT-20250201-001', 1, 'AMO202501', 20, 18.50, 370.00, '内科病房', 3, '2025-02-01 09:30:00', '住院治疗', 'completed'),
('OUT-20250201-002', 2, 'IBU202502', 15, 12.30, 184.50, '急诊科', 3, '2025-02-01 10:15:00', '急诊用药', 'completed');

-- -----------------------------------------------------
-- 基础人员与处方数据
-- -----------------------------------------------------
INSERT INTO patients (patient_number, full_name, gender, phone, email, address, insurance_number, portal_user_id) VALUES
('PT2025001', '王强 / Wang Qiang', 'M', '13900000011', 'wangqiang@example.com', '上海市徐汇区虹桥路188号 / 188 Hongqiao Rd, Shanghai', 'INS-2025001', NULL),
('PT2025002', '李静 / Li Jing', 'F', '13900000022', 'lijing@example.com', '北京市海淀区中关村大街66号 / 66 Zhongguancun Ave, Beijing', 'INS-2025002', NULL),
('PT-TEST-001', '测试患者 / Demo Patient', 'Other', '13800000004', 'patient@hospital.com', '测试地址 / Demo Address', 'TEST-INS-001', 4);

INSERT INTO doctors (doctor_number, full_name, specialization, department, phone, email, portal_user_id) VALUES
('DR2025001', '赵明 / Zhao Ming', '呼吸内科 / Pulmonology', '呼吸科 / Respiratory Dept', '13700000033', 'zhaoming@hospital.com', NULL),
('DR2025002', '陈丽 / Chen Li', '心血管内科 / Cardiology', '心内科 / Cardio Dept', '13700000044', 'chenli@hospital.com', NULL),
('DOC-TEST-001', '测试医生 / Demo Doctor', '综合 / General', '测试科室 / Demo Dept', '13800000002', 'doctor@hospital.com', 2);

INSERT INTO prescriptions (prescription_number, patient_id, doctor_id, prescription_date, diagnosis, status, total_amount, notes) VALUES
('RX20250001', 1, 1, '2025-02-01 08:45:00', '社区获得性肺炎 / Community-acquired pneumonia', 'partially_filled', 296.50, '患者有青霉素过敏史，注意观察 / Allergic to penicillin, monitor closely'),
('RX20250002', 2, 2, '2025-02-02 14:20:00', '高血压伴胃炎 / Hypertension with gastritis', 'pending', 77.80, '按医嘱复诊 / Follow-up per doctor'),
('RX20250003', 3, 3, '2025-02-03 10:10:00', '例行复诊 / Routine revisit', 'pending', 68.00, '线上随访处方 / Telehealth prescription');

INSERT INTO prescription_items (prescription_id, drug_id, quantity_prescribed, quantity_dispensed, dosage_instructions, duration_days, unit_price, total_price, status, dispensed_by, dispensed_date) VALUES
(1, 5, 2, 2, '每次2揿，每4小时一次（急性发作时）', 5, 68.00, 136.00, 'dispensed', 3, '2025-02-01 09:35:00'),
(1, 1, 1, 0, '0.5g 每8小时一次，饭后服用', 7, 26.50, 26.50, 'pending', NULL, NULL),
(1, 2, 1, 1, '0.2g 每6小时一次，必要时服用', 5, 18.90, 18.90, 'dispensed', 3, '2025-02-01 09:40:00'),
(2, 3, 1, 0, '20mg 每晚一次，饭后服用', 30, 45.00, 45.00, 'pending', NULL, NULL),
(2, 4, 1, 0, '20mg 每日一次，早餐前服用', 14, 32.80, 32.80, 'pending', NULL, NULL),
(3, 1, 1, 0, '0.5g 每12小时一次', 5, 26.50, 26.50, 'pending', NULL, NULL);

-- =====================================================
-- 完成
-- =====================================================

