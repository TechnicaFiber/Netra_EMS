const { sendEmail, readTemplateFile } = require("../utils/emailUtils");
const Handlebars = require("handlebars");
const User = require("../models/user");
const Role = require("../models/role");

async function addusersendmail(data, createdby) {
  const to = data.email;
  const username = data.userName;
  const password = data.password;

  try {
    const source = readTemplateFile("addnewuser.html");
    const template = Handlebars.compile(source);
    const html = template({ username, password });
    const subject = "User added";
    await sendEmail(to, html, subject);
    console.log("Email sent successfully!");
  } catch (error) {
    console.error("Failed to send email:", error);
  }
}

async function deleteusersendmail(data) {
  const to = data.email;
  try {
    const source = readTemplateFile("deleteuser.html");
    const template = Handlebars.compile(source);
    const html = template();
    const subject = "User deleted";
    await sendEmail(to, html, subject);
    console.log("Email sent successfully!");
  } catch (error) {
    console.error("Failed to send email:", error);
  }
}

async function editusersendmail(updatedUserData, to, updatedRole) {
  try {
    const formatRoleName = (role) => {
      if (!role || !role.roleName) return null;
      return role.roleName
        .split("_")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");
    };
console.log(updatedUserData.newPassword);

    // Prepare template data
    const templateData = {
      ...updatedUserData,
      roleName: updatedRole ? formatRoleName(updatedRole) : null,
      statusText:
        typeof updatedUserData.isActive === "boolean"
          ? updatedUserData.isActive
            ? "Active"
            : "Inactive"
          : null,
      ResetedPassword : updatedUserData.newPassword,
    };

    let source, subject;

    // Decide which template to use
    if (updatedUserData.newPassword) {
      source = readTemplateFile("resetPassword.html"); // use your password reset template
      subject = "Password Reset";
    }
    else if (typeof updatedUserData.isActive === "boolean") {
      if (updatedUserData.isActive) {
        // User Activated Email
        source = readTemplateFile("activateUser.html");
        subject = "Account Activated";
      } else {
        // User Deactivated Email
        source = readTemplateFile("deactivateUser.html");
        subject = "Account Deactivated";
      }
    } else {
      // Default Profile Update Email
      source = readTemplateFile("edituser.html");
      subject = "User Profile Updated";
    }

    const template = Handlebars.compile(source);
    const html = template(templateData);

    await sendEmail(to, html, subject);
    console.log("Email sent successfully!");
  } catch (error) {
    console.error("Failed to send email:", error);
  }
}


async function sendOTP(email, otp) {
  const to = email;
  const Otp = otp;
  try {
    console.log();
    const source = readTemplateFile("sendotp.html");
    const template = Handlebars.compile(source);
    const html = template({ Otp });
    const subject = "Password Reset OTP";
    await sendEmail(to, html, subject);
    console.log("Email sent successfully!");
  } catch (error) {
    console.error("Failed to send email:", error);
  }
}

async function sendAlarmEmail(alarmData, to) {
  try {
    const adminRole = await Role.findOne({ where: { roleName: "admin" } });

    if (!adminRole) {
      console.log("Admin role not found.");
      return;
    }

    const adminUsers = await User.findAll({ where: { emailAccess: true } });
    
    if (!adminUsers.length) {
      console.log("No users found With Email Access.");
      return;
    }

    const source = await readTemplateFile("alarm.html");
    const template = Handlebars.compile(source);
    const html = template(alarmData);
    const subject = "New Alarm Triggered";

    for (const admin of adminUsers) {
      const to = admin.email;
      await sendEmail(to, html, subject);
      console.log(`Alarm email sent to ${admin.email} successfully!`);
    }
  } catch (error) {
    console.error("Failed to send alarm email:", error);
  }
}

async function sendHumidityAlarmEmail(alarmData) {
  try {
    const adminRole = await Role.findOne({ where: { roleName: "admin" } });

    if (!adminRole) {
      console.log("Admin role not found.");
      return;
    }

    const adminUsers = await User.findAll({ where: { emailAccess: true } });

    if (!adminUsers.length) {
      console.log("No users found With Email Access.");
      return;
    }

    // Load and compile the email template
    const source = await readTemplateFile("humidityAlarm.html");
    const template = Handlebars.compile(source);
    const html = template(alarmData);

    const subject = "Humidity Alarm Triggered";

    // Send to all admins
    for (const admin of adminUsers) {
      await sendEmail(admin.email, html, subject);
      console.log(`Humidity alarm email sent to ${admin.email}`);
    }
  } catch (error) {
    console.error("Failed to send humidity alarm email:", error);
  }
}

async function sendSmokeAlarmEmail(alarmData) {
  try {
    const adminRole = await Role.findOne({ where: { roleName: "admin" } });

    if (!adminRole) {
      console.log("Admin role not found.");
      return;
    }

    const adminUsers = await User.findAll({ where: { emailAccess: true } });

    if (!adminUsers.length) {
      console.log("No users found With Email Access.");
      return;
    }

    // Load and compile the smoke alarm email template
    const source = await readTemplateFile("smokeAlarm.html");
    const template = Handlebars.compile(source);
    const html = template(alarmData);

    const subject = "Smoke Alarm Triggered";

    // Send to all admin users
    for (const admin of adminUsers) {
      await sendEmail(admin.email, html, subject);
      console.log(`Smoke alarm email sent to ${admin.email}`);
    }
  } catch (error) {
    console.error("Failed to send smoke alarm email:", error);
  }
}
module.exports = {
  addusersendmail,
  editusersendmail,
  sendOTP,
  sendAlarmEmail,
  deleteusersendmail,
  sendHumidityAlarmEmail,
  sendSmokeAlarmEmail
};
