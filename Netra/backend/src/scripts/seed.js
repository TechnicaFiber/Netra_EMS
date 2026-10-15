const User = require("../models/user");
const emailconfig = require("../models/emailconfig");
const { Role, Privilege, RolePrivilege } = require("../models/index");
const { hashPassword } = require("../utils/passwordUtils");
require("dotenv").config();
const fs = require("fs").promises;
const path = require("path");
const {DeviceTypes} =  require('../enums/sensorTypes');
const DeviceType = require("../models/deviceType");
async function seedInitialDatabase() {
  try {
    await seedRolesAndPrivileges();
    await seedAdminUser();
    await uploadFolder();
    await seedemailconfig();
    await seedDeviceTypes();
  } catch (error) {
    console.error("Error seeding roles, privileges, and admin user:", error);
  }
}

async function seedRolesAndPrivileges() {
  try {
    await seedRoles();
    await seedPrivileges();
    await seedRolePrivilegeRelationships();
  } catch (error) {
    throw error;
  }
}

async function seedAdminUser() {
  try {
    const adminRole = await Role.findOne({ where: { roleName: "admin" } });
    if (!adminRole) {
      throw new Error("Admin role not found.");
    }

    const admin = await User.findOne({ where: { userName: "admin" } });
    if (!admin) {
      const hashedPassword = await hashPassword(process.env.ADMIN_PASSWORD);
      await User.create({
        email: "admin@nestgroup.net",
        userName: "admin",
        password: hashedPassword,
        phoneNumber: "9876543210",
        employeeId: "EMP000",
        roleId: adminRole.id,
        emailAccess : true
      });
      console.log("Admin user created successfully.");
    } else {
      console.log("Admin user already exists.");
    }
  } catch (error) {
    throw error;
  }
}

async function seedRoles() {
  try {
    const roles = await Role.findAll();
    if (roles.length === 0) {
      await Role.bulkCreate([
        { roleName: "admin" },
        { roleName: "operator" },
        { roleName: "user" },
        { roleName: "observer" },
        { roleName: "external_user" },
      ]);
      console.log("Roles created successfully.");
    } else {
      console.log("Roles already exist.");
    }
  } catch (error) {
    throw error;
  }
}

async function seedPrivileges() {
  try {
    const privileges = await Privilege.findAll();
    if (privileges.length === 0) {
      await Privilege.bulkCreate([
        { privilegeName: "alarm management" },
        { privilegeName: "dts management" },
        { privilegeName: "user management" },
        { privilegeName: "view" },
      ]);
      console.log("Privileges created successfully.");
    } else {
      console.log("Privileges already exist.");
    }
  } catch (error) {
    throw error;
  }
}

async function seedRolePrivilegeRelationships() {
  try {
  let  rolePrivileges = await RolePrivilege.findAll();
    if (rolePrivileges.length == 0) {
      const adminRole = await Role.findOne({ where: { roleName: "admin" } });
      const operatorRole = await Role.findOne({
        where: { roleName: "operator" },
      });
      const basicUserRole = await Role.findOne({
        where: { roleName: "user" },
      });

      const alarmManagementPrivilege = await Privilege.findOne({
        where: { privilegeName: "alarm management" },
      });
      const dtsManagementPrivilege = await Privilege.findOne({
        where: { privilegeName: "dts management" },
      });
      const userManagementPrivilege = await Privilege.findOne({
        where: { privilegeName: "user management" },
      });
      const viewPrivilege = await Privilege.findOne({
        where: { privilegeName: "view" },
      });

      // Seed RolePrivilege table
      await RolePrivilege.bulkCreate([
        { RoleId: adminRole.id, PrivilegeId: alarmManagementPrivilege.id },
        { RoleId: adminRole.id, PrivilegeId: dtsManagementPrivilege.id },
        { RoleId: adminRole.id, PrivilegeId: userManagementPrivilege.id },
        { RoleId: operatorRole.id, PrivilegeId: alarmManagementPrivilege.id },
        { RoleId: operatorRole.id, PrivilegeId: dtsManagementPrivilege.id },
        { RoleId: basicUserRole.id, PrivilegeId: viewPrivilege.id },
      ]);
      console.log("Role-Privilege relationships seeded successfully.");
    } else {
      console.log("Role-Privilege already exists");
    }
  } catch (error) {
    throw error;
  }
}

async function uploadFolder() {
  const uploadsDir = path.join(__dirname, "../..", "uploads");
  try {
    await fs.access(uploadsDir);
  } catch (error) {
    console.log("Creating uploads directory...");
    await fs.mkdir(uploadsDir, { recursive: true });
    console.log("Uploads directory created.");
  }
}

async function seedemailconfig() {
  try {
    const configdata = {
      host: process.env.email_host,
      port: process.env.email_port,
      secure: process.env.email_secure,
      auth_user: process.env.email_mailId,
      auth_password: process.env.email_pass,
      tls_rejectUnauthorized: process.env.tls_rejectUnauthorized,
      senderAddress: process.env.email_senderAddress,
    };
    const emailconfigs = await emailconfig.findOne();

    if (!emailconfigs) {
      await emailconfig.create(configdata);
      console.log("Email config Added successfully");
    } else {
     await emailconfigs.update(configdata);
      console.log("Email config updated successfully");
    }
  } catch (error) {
    throw error;
  }
}

async function seedDeviceTypes() {
  for (const type of DeviceTypes) {
    await DeviceType.upsert(type); // Insert or update based on name
  }
  console.log("Device types synced.");
}
module.exports = seedInitialDatabase;
