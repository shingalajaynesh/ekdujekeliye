import {
  loginWithCredentials,
  buildSessionCookieHeader,
  buildClearSessionCookieHeader,
  listUsers,
  createTeamUser,
  updateTeamUser
} from './auth.service.js';

export async function login(req, res) {
  try {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress || '';

    const result = await loginWithCredentials(req.body || {}, clientIp);
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
        code: result.code || 'LOGIN_FAILED'
      });
    }

    res.setHeader('Set-Cookie', buildSessionCookieHeader(result.token, result.ttlSeconds));
    return res.json({
      success: true,
      data: { user: result.user }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Unable to process login.', code: 'LOGIN_ERROR' });
  }
}

export function logout(_req, res) {
  res.setHeader('Set-Cookie', buildClearSessionCookieHeader());
  return res.json({ success: true, data: { loggedOut: true } });
}

export function getMe(req, res) {
  return res.json({
    success: true,
    data: { user: req.mvUser }
  });
}

export async function getUsers(_req, res) {
  try {
    const users = await listUsers();
    return res.json({ success: true, data: users });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, code: 'USERS_FETCH_ERROR' });
  }
}

export async function postUser(req, res) {
  try {
    const created = await createTeamUser(req.body || {}, req.mvUser);
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    const status = err?.code === 11000 ? 409 : 400;
    return res.status(status).json({ success: false, error: err?.code === 11000 ? 'Username already exists.' : err.message, code: 'USER_CREATE_ERROR' });
  }
}

export async function patchUser(req, res) {
  try {
    const updated = await updateTeamUser(req.params.id, req.body || {}, req.mvUser);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, code: 'USER_UPDATE_ERROR' });
  }
}
