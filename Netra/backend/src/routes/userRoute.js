const express = require("express");
const router = express.Router();
const {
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
} = require("../manager/userManager");
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  isAdmin,
  isSelfOrAdmin,
  isOperatorOrAdmin,
  isOperatorOrAdminOrUser,
} = require("../middleware/userMiddleware");

router.post("/login", login);
router.use("/user", jwtAuthenticate);
router.post("/user/add", isAdmin, addUser);
router.post("/user/edit", isSelfOrAdmin, editUser);
router.post("/user/delete", isAdmin, deleteUser);
router.post("/user/list", isOperatorOrAdminOrUser, listUsers);
router.post("/user/info", infoUser);
router.post("/user/roles", isAdmin, listRoles);
router.post("/user/privileges", listPrivileges);
router.post("/user/password", isSelfOrAdmin, changePassword);
router.post("/forgetpassword", forgetpassword);
router.post("/changepassword", validateotp);
module.exports = router;
