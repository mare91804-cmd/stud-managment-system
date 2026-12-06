/**
 * Role-Based Access Control (RBAC) Middleware
 * @param  {...string} allowedRoles Allowed roles for this endpoint
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before checking permissions.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role "${req.user.role}" is not permitted to access this resource.`
      });
    }

    next();
  };
}

module.exports = authorizeRoles;
