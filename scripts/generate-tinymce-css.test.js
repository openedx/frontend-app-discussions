import fs from 'fs';

import { generate, OUTPUT_PATH } from './generate-tinymce-css';

describe('generate-tinymce-css', () => {
  it('matches the committed module (run `npm run tinymce:css` if this fails)', () => {
    const generated = generate();
    expect(generated).toContain('.mce-content-body');
    expect(fs.readFileSync(OUTPUT_PATH, 'utf8')).toEqual(generated);
  });
});
