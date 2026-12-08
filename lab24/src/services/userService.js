import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { check, editable, required, problem } from '../models/user.js';
export class UserService {
  constructor(model, notify) {
    this.model = model;
    this.notify = notify;
    this.mail = nodemailer.createTransport({ jsonTransport: true });
  }
  async prepare(data, partial = false) {
    const value = check(partial ? editable : required, data);
    if (value.password) {
      value.passwordHash = await bcrypt.hash(value.password, 10);
      delete value.password;
    }
    return value;
  }
  async create(data) {
    const value = await this.prepare(data);
    if (await this.model.findByEmail(value.email))
      throw problem(409, 'Email zanyat');
    const row = await this.model.create({ ...value, role: 'user' });
    await this.mail.sendMail({
      from: 'lab@example.test',
      to: row.email,
      subject: 'Registraciya',
      text: 'Uchetnaya zapis sozdana'
    });
    this.notify('insert', row._id);
    return row;
  }
  async update(id, data) {
    const value = await this.prepare(data, true);
    const row = await this.model.update(id, value);
    if (!row) throw problem(404, 'Polzovatel ne naiden');
    this.notify('update', row._id);
    return row;
  }
  async delete(id) {
    const row = await this.model.delete(id);
    if (!row) throw problem(404, 'Polzovatel ne naiden');
    this.notify('delete', row._id);
    return row;
  }
}
