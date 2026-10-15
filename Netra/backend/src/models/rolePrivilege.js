const sequelize = require('../config/database');

const RolePrivilege = sequelize.define('RolePrivilege', {
    
},{timestamps:false});




module.exports = RolePrivilege;
