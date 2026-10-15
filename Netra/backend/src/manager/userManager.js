const { LOCK } = require("sequelize");
const {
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
} = require("../controllers/userController");
const {
  addusersendmail,
  editusersendmail,
  sendOTP,
  deleteusersendmail,
} = require("../emailservice/emailcontroller");
const generateToken = require("../utils/jwtUtils");
const { comparePasswords } = require("../utils/passwordUtils");

const login = async (req, res) => {
  try {
    const MAX_LOGIN_ATTEMPTS = process.env.MAX_LOGIN_ATTEMPTS || 5;
    const LOCK_TIME = (process.env.LOGIN_LOCK_TIME || 5) * 1000 * 60;
    const { email, password } = req.body;

    const user = await findUserByEmail(email);

    // If the user is not found, handle it separately
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    // Check if the account is locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
      const minutesRemaining = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return res.status(403).json({
        success: false,
        message: `Account is locked due to too many failed attempts. Try again after ${minutesRemaining} minute.`,
      });
    }

    // Check if the account is deactivated
    if (!user.isActive) {
      return res
        .status(403)
        .json({ success: false, message: "Your account is deactivated" });
    }

    const isPasswordValid = await comparePasswords(password, user.password);

    if (!isPasswordValid) {
      // Increment the failed login attempts
      user.loginAttempts += 1;
      const attemptsLeft = MAX_LOGIN_ATTEMPTS - user.loginAttempts;
      // If login attempts exceed the limit, lock the account
      if (user.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockUntil = Date.now() + LOCK_TIME; // Lock the account for the lock time
        await user.save();
        return res.status(403).json({
          success: false,
          message: `Account is locked due to too many failed attempts. Try again after ${Math.ceil(
            LOCK_TIME / 60000
          )} minute.`,
        });
      }

      await user.save();
      return res
        .status(401)
        .json({
          success: false,
          message: `Invalid password. ${attemptsLeft} attempt(s) left.`,
          attemptsLeft,
        });
    }

    // If login is successful, reset login attempts and lockUntil
    user.loginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const token = generateToken(user.id, user.roleId);
    res.status(200).json({ success: true, token, roleId: user.roleId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const addUser = async (req, res) => {
  try {
    const { email, userName, phoneNumber, employeeId } = req.body;
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User with this email already exists",
      });
    }
    const existingUserName = await findUserByUserName(userName);
    if (existingUserName) {
      return res.status(400).json({
        success: false,
        message: "User with this User Name already exists",
      });
    }
    const existingPhoneNumber = await findUserByphoneNumber(phoneNumber);
    if (existingPhoneNumber) {
      return res.status(400).json({
        success: false,
        message: "User with this Phone Number already exists",
      });
    }
    const existingemployeeId = await findUserByemployeeId(employeeId);
    if (existingemployeeId) {
      return res.status(400).json({
        success: false,
        message: "User with this Employee Id already exists",
      });
    }
    const user = await createUser(req.body, req.userId);
    res
      .status(200)
      .json({
        success: true,
        message: "User Added Successfully",
        userId: user.id,
      });
    addusersendmail(req.body, req.userId);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const editUser = async (req, res) => {
  try {
    const { id } = req.body;
    const { userToUpdate, activationMessage, updatedRole } = await updateUser(
      id,
      req.body,
      req.userId,
      req.roleId
    );
    const successMessage = activationMessage || "User Updated Successfully";
    res.status(200).json({ success: true, message: successMessage });

    editusersendmail(req.body, userToUpdate.email, updatedRole);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.body;
    const remove = await removeUser(id, req.userId);
    res
      .status(200)
      .json({ success: true, message: "User Deleted Successfully" });
    deleteusersendmail(remove);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const listUsers = async (req, res) => {
  try {
    const users = await getAllUsers(req.body, req.userId);
    res.status(200).json({ success: true, message: { data: users } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const infoUser = async (req, res) => {
  try {
    const user = await getUser(req);
    res.status(200).json({ success: true, message: { data: user } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const listRoles = async (req, res) => {
  try {
    const roles = await getRoles(req.body);
    res.status(200).json({ success: true, message: { data: roles } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const listPrivileges = async (req, res) => {
  try {
    const privileges = await getPrivileges(req.body.id);
    res.status(200).json({ success: true, message: { data: privileges } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const result = await resetPassword(req);
    res
      .status(200)
      .json({ success: true, message: "Password changed successfully" });

    if (result?.sendMail) {
     
      editusersendmail(req.body, result.userToUpdate.email);
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const forgetpassword = async (req, res) => {
  try {
    const user = await generateotp(req.body);
    await sendOTP(user.email, user.resetPasswordOtp);
    res
      .status(200)
      .json({ success: true, message: "OTP Send to the Registered Mailid" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const validateotp = async (req, res) => {
  try {
    await checkotp(req.body);
    // sendOTP(user.email,user.resetPasswordOtp)
    res
      .status(200)
      .json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  login,
  addUser,
  editUser,
  deleteUser,
  listUsers,
  infoUser,
  listRoles,
  listPrivileges,
  changePassword,
  forgetpassword,
  validateotp,
};
