import { expect, test } from 'vitest';
import { parseMemberImport } from '../lib/admin-import';

test('impor CSV mempertahankan nol di depan dan melaporkan NIM duplikat/baris tidak valid', () => {
  const preview = parseMemberImport('nim,name\n0012345,"Nama, Lengkap"\n0012345,Duplikat\nN/A,Salah', 'csv');
  expect(preview.rows).toMatchObject([{ nim: '0012345', name: 'Nama, Lengkap', line: 2 }]);
  expect(preview.errors).toEqual([expect.stringContaining('Baris 3'), expect.stringContaining('Baris 4')]);
});

test('impor JSON menolak NIM angka tanpa mengubah data', () => {
  const preview = parseMemberImport('[{"nim":123456,"name":"Salah"},{"nim":"0123456","name":"Valid"}]', 'json');
  expect(preview.rows.map(row => row.nim)).toEqual(['0123456']);
  expect(preview.errors[0]).toContain('Baris 1');
});
