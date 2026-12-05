import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID, createHash } from 'node:crypto';
import { check, loginSchema, problem } from '../models/user.js';
const digest = (t) => createHash('sha256').update(t).digest('hex');
export class Auth {
  constructor(users, sessions, secret) {
    if (!secret || secret.length < 32)
      throw Error('Zadaite JWT_SECRET ot 32 simvolov');
    Object.assign(this, { users, sessions, secret });
  }
  async tokens(user) {
    const data = {
      userId: String(user._id),
      email: user.email,
      role: user.role
    };
    const sign = (type, expiresIn) =>
      jwt.sign({ ...data, type }, this.secret, {
        expiresIn,
        algorithm: 'HS256',
        jwtid: randomUUID()
      });
    const accessToken = sign('access', '15m'),
      refreshToken = sign('refresh', '7d');
    await this.sessions.insertOne({
      _id: digest(refreshToken),
      expires: new Date(Date.now() + 604800000)
    });
    return { accessToken, refreshToken };
  }
  verify(token, type) {
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (payload.type !== type) throw Error();
      return payload;
    } catch (e) {
      throw problem(
        401,
        e.name === 'TokenExpiredError'
          ? 'Token istek, obnovite ego'
          : 'Trebuetsya deistvitelnyi token'
      );
    }
  }
  async login(data) {
    const input = check(loginSchema, data),
      user = await this.users.findByEmail(input.email);
    const ok =
      Boolean(user?.passwordHash) &&
      (await bcrypt.compare(input.password, user.passwordHash));
    console.log(JSON.stringify({ sobytie: 'popytka vhoda', uspeh: ok }));
    if (!ok) throw problem(401, 'Nevernye dannye vhoda');
    return this.tokens(user);
  }
  async consume(token) {
    const p = this.verify(token, 'refresh');
    const old = await this.sessions.findOneAndDelete({ _id: digest(token) });
    if (!old) throw problem(401, 'Sessiya zavershena');
    return p;
  }
  async refresh(token) {
    const p = await this.consume(token);
    const user = await this.users.findById(p.userId);
    if (!user) throw problem(401, 'Sessiya zavershena');
    return this.tokens(user);
  }
}
