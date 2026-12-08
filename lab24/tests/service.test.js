import { expect, jest, test } from '@jest/globals';
import { UserService } from '../src/services/userService.js';
test('servis proveriaet email pered zapisyu', async () => {
  const model = {
    findByEmail: jest.fn().mockResolvedValue({}),
    create: jest.fn()
  };
  const s = new UserService(model, jest.fn());
  await expect(
    s.create({ name: 'Ivan', email: 'ivan@example.test', group_name: '477' })
  ).rejects.toMatchObject({ status: 409 });
  expect(model.create).not.toHaveBeenCalled();
});
