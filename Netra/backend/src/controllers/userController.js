const { hashPassword, comparePasswords } = require("../utils/passwordUtils");
const User = require("../models/user");
const Role = require("../models/role");
const { RolePrivilege, Privilege } = require("../models/index");
const { Op, where } = require("sequelize");
const otpGenerator = require("otp-generator");

async function findUserByEmail(email) {
  try {
    const user = await User.findOne({ where: { email, isDeleted: false } });
    return user;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function findUserByUserName(userName) {
  try {
    const user = await User.findOne({ where: { userName, isDeleted: false } });
    return user;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function findUserByphoneNumber(phoneNumber) {
  try {
    const user = await User.findOne({
      where: { phoneNumber, isDeleted: false },
    });
    return user;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function findUserByemployeeId(employeeId) {
  try {
    const user = await User.findOne({
      where: { employeeId, isDeleted: false },
    });
    return user;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function createUser(user, createdById) {
  try {
    const hashedPassword = await hashPassword(user.password);
    const existingUser = await findUserByEmail(user.email);
    if (existingUser) {
      throw new Error("User with this email already exists");
    }
    const newUser = await User.create({
      email: user.email,
      password: hashedPassword,
      userName: user.userName,
      phoneNumber: user.phoneNumber,
      employeeId: user.employeeId,
      roleId: user.roleId,
      createdBy: createdById,
      emailAccess: user.emailAccess
    });
    return newUser;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function updateUser(userId, updatedUserData, updatedById, roleId) {
  try {
    const userToUpdate = await User.findByPk(userId);
    if (!userToUpdate || userToUpdate.isDeleted) {
      throw new Error("User not found");
    }
    if (updatedUserData.email) {
      const existingUser = await findUserByEmail(updatedUserData.email);
      if (existingUser) {
        throw new Error("User with this email already exists");
      }
    }
    if (updatedUserData.userName) {
      const existingUserName = await findUserByUserName(
        updatedUserData.userName
      );
      if (existingUserName) {
        throw new Error("User with this userName already exists");
      }
    }
    if (updatedUserData.phoneNumber) {
      const existingPhoneNumber = await findUserByphoneNumber(
        updatedUserData.phoneNumber
      );
      if (existingPhoneNumber) {
        throw new Error("User with this phoneNumber already exists");
      }
    }
    if (updatedUserData.employeeId) {
      const existingemployeeId = await findUserByemployeeId(
        updatedUserData.employeeId
      );
      if (existingemployeeId) {
        throw new Error("User with this employeeId already exists");
      }
    }
    let activationMessage = null;
    let updatedRole = null;

    if (roleId == 1) {
      if (
        updatedUserData.hasOwnProperty("isActive") &&
        userToUpdate.isActive !== updatedUserData.isActive
      ) {
        activationMessage = updatedUserData.isActive
          ? "User activated successfully"
          : "User deactivated successfully";
      }

      if (
        updatedUserData.roleId &&
        updatedUserData.roleId !== userToUpdate.roleId
      ) {
        updatedRole = await Role.findByPk(updatedUserData.roleId);
        if (!updatedRole) {
          throw new Error("Invalid Role ID");
        }
      }

      await userToUpdate.update({
        userName: updatedUserData.userName,
        email: updatedUserData.email,
        phoneNumber: updatedUserData.phoneNumber,
        employeeId: updatedUserData.employeeId,
        roleId: updatedUserData.roleId,
        isActive: updatedUserData.isActive,
        updatedBy: updatedById,
        emailAccess:updatedUserData.emailAccess
      });
    } else {
      await userToUpdate.update({
        userName: updatedUserData.userName,
        updatedBy: updatedById,
      });
    }
    return { userToUpdate, activationMessage, updatedRole };
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function removeUser(userId, deletedById) {
  try {
    const userToDelete = await User.findByPk(userId);
    if (!userToDelete || userToDelete.isDeleted) {
      throw new Error("User not found");
    }
    await userToDelete.update({
      isDeleted: true,
      deletedBy: deletedById,
    });
    return userToDelete;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function getAllUsers(userData, userId) {
  try {
    let whereCondition = {
      isDeleted: false,
    };
    if (userData.hasOwnProperty("manager") && userData.manager === true) {
      whereCondition.isActive = true;
      whereCondition.roleId = [1, 2,3];
      whereCondition.id = {
        [Op.notIn]: [userId],
      };
    }

    const users = await User.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Role,
        },
      ],
      attributes: {
        exclude: [
          "password",
          "isDeleted",
          "createdBy",
          "deletedBy",
          "updatedBy",
          "createdAt",
          "updatedAt",
        ],
      },
    });
    const modifiedUsers = users.map((user) => ({
      id: user.id,
      email: user.email,
      userName: user.userName,
      phoneNumber: user.phoneNumber,
      employeeId: user.employeeId,
      isActive: user.isActive,
      roleId: user.roleId,
      imageUrl: user.imageUrl,
      role: user.Role ? user.Role.roleName : null,
      emailAccess:user.emailAccess
    }));

    return modifiedUsers;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function getRoles(payload) {
  try {
    const { edit } = payload;
    const roles = await Role.findAll({
      attributes: ["id", "roleName"],
    });
    if (edit) {
      return roles;
    }
    return roles.filter((role) => role.roleName !== "admin");
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function getUser(data) {
  try {
    const userId = data.body.id || data.userId;
    const user = await User.findByPk(userId, {
      attributes: {
        exclude: [
          "password",
          "createdBy",
          "deletedBy",
          "updatedBy",
          "createdAt",
          "updatedAt",
        ],
      },
    });
    if (!user || user.isDeleted) {
      throw new Error("User not found");
    }
    return user;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function getPrivileges(roleId) {
  try {
    const privilegesByRole = await Role.findOne({
      where: { id: roleId },
      attributes: [],
      include: {
        model: Privilege,
        attributes: ["privilegeName"],
        through: {
          model: RolePrivilege,
          attributes: [],
        },
      },
    });
    const privilegeNames = privilegesByRole.Privileges.map(
      (privilege) => privilege.privilegeName
    );
    return privilegeNames;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function resetPassword(req) {
  try {
    const roleId = req.roleId;
    const userId = req.userId;
    const { id, oldPassword, newPassword } = req.body;
    const userToUpdate = await User.findByPk(id);

    if (!userToUpdate || userToUpdate.isDeleted) {
      throw new Error("User not found");
    }

    const newHashedPassword = await hashPassword(newPassword);

    if (roleId == 1) {
      if (userToUpdate.id == userId) {
        const isPasswordValid = await comparePasswords(
          oldPassword,
          userToUpdate.password
        );
        if (!isPasswordValid) {
          throw new Error("Password is incorrect. Please try again");
        }
        const isPasswordSame = await comparePasswords(
          newPassword,
          userToUpdate.password
        );

        if (isPasswordSame) {
          throw new Error("New Password should not same as Old password");
        }
        await userToUpdate.update({ password: newHashedPassword });
        return { userToUpdate: null, sendMail: false };
      } else {
        const isPasswordSame = await comparePasswords(
          newPassword,
          userToUpdate.password
        );
        if (isPasswordSame) {
          throw new Error("New Password should not same as Old password");
        }
        await userToUpdate.update({ password: newHashedPassword });
        return { userToUpdate, sendMail: true };
      }
    } else {
      const isPasswordValid = await comparePasswords(
        oldPassword,
        userToUpdate.password
      );

      if (!isPasswordValid) {
        throw new Error("Password is incorrect. Please try again");
      }
      const isPasswordSame = await comparePasswords(
        newPassword,
        userToUpdate.password
      );
      if (isPasswordSame) {
        throw new Error("New Password should not same as Old password");
      }
      await userToUpdate.update({ password: newHashedPassword });
      return { userToUpdate: null, sendMail: false };
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function generateotp(data) {
  try {
    const { email } = data;
    const user = await User.findOne({ where: { email: email } });

    if (!user || user.isDeleted) {
      throw new Error("User not found");
    } else {
      const otp = otpGenerator.generate(6, {
        digits: true,
        alphabets: false,
        upperCase: false,
        specialChars: false,
      });
      const resetPasswordOtp = otp;
      const resetPasswordOtpExpires = Date.now() + 300000; // 5 min
      await user.update({ resetPasswordOtp, resetPasswordOtpExpires });
      return user;
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function checkotp(data) {
  try {
    const { email, otp, newpassword } = data;
    console.log(email, otp);
    const user = await User.findOne({
      where: {
        email: email,
        resetPasswordOtp: otp,
        resetPasswordOtpExpires: {
          [Op.gt]: new Date(),
        },
      },
    });
    if (!user) {
      throw new Error("OTP is invalid or has expired.");
    } else {
      const hashedPassword = await hashPassword(newpassword);

      const isPasswordSame = await comparePasswords(newpassword, user.password);
      if (isPasswordSame) {
        throw new Error("New Password should not same as Old password");
      }
      await user.update({ password: hashedPassword });
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
}

module.exports = {
  findUserByEmail,
  createUser,
  updateUser,
  removeUser,
  getAllUsers,
  getUser,
  getRoles,
  getPrivileges,
  resetPassword,
  generateotp,
  checkotp,
  findUserByUserName,
  findUserByphoneNumber,
  findUserByemployeeId,
};
