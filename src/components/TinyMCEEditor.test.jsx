import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntlProvider } from '@openedx/frontend-base';

import { contentCss, contentUiCss } from './tinymceContentCss';
import TinyMCEEditor from './TinyMCEEditor';
import tinymceEditorStyle from './tinymceEditorStyle';

const mockEditorInit = jest.fn();

jest.mock('@tinymce/tinymce-react', () => ({
  __esModule: true,
  Editor: ({ init }) => {
    mockEditorInit(init);
    return <textarea data-testid="tinymce-editor" />;
  },
}));

describe('TinyMCEEditor', () => {
  it('passes TinyMCE\'s content CSS and the app\'s editor style as content_style', () => {
    render(
      <IntlProvider locale="en">
        <MemoryRouter>
          <TinyMCEEditor />
        </MemoryRouter>
      </IntlProvider>,
    );

    const { content_style: contentStyle, content_css: contentCssOption } = mockEditorInit.mock.calls[0][0];
    expect(contentCssOption).toBe(false);
    expect(contentCss).toContain('.mce-content-body');
    expect(contentUiCss).toContain('.mce-');
    expect(contentStyle).toBe([contentCss, contentUiCss, tinymceEditorStyle].join('\n'));
  });
});
