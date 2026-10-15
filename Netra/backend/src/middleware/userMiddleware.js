const isAdmin = (req, res, next) => {
  if (req.roleId === 1) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. Only admins are allowed to perform this action.",
      });
  }
};

const isSelfOrAdmin = (req, res, next) => {
  if (req.roleId === 1 || req.body.id === req.userId) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. You do not have permission to perform this action.",
      });
  }
};

const isOperatorOrAdmin = (req, res, next) => {
  if (req.roleId === 1 || req.roleId == 2) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. You do not have permission to perform this action.",
      });
  }
};

const isUserOrAdmin = (req, res, next) => {
  if (req.roleId === 1 || req.roleId == 3) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. You do not have permission to perform this action.",
      });
  }
};

const isExternalUser = (req, res, next) => {
  if (req.roleId === 5) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. You do not have permission to perform this action.",
      });
  }
};

const isOperatorOrAdminOrUser = (req, res, next) => {
  if (req.roleId === 1 || (req.roleId == 2) || (req.roleId == 3)) {
    next();
  } else {
    res
      .status(403)
      .json({
        success: false,
        message:
          "Access denied. You do not have permission to perform this action.",
      });
  }
};
module.exports = {
  isAdmin,
  isSelfOrAdmin,
  isOperatorOrAdmin,
  isUserOrAdmin,
  isExternalUser,
  isOperatorOrAdminOrUser,
};
