const userService = require('../services/userService');

async function listUsers(req, res, next) {
  try {
    const { role, search, isActive } = req.query;
    const parsedActive =
      isActive === 'true' ? true : isActive === 'false' ? false : undefined;
    const users = await userService.listUsers({ role, search, isActive: parsedActive });
    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await userService.adminUpdateUser(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  updateUser,
};
