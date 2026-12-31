import { useState } from 'react';

import { Form } from '@openedx/paragon';
import { Help, Post } from '@openedx/paragon/icons';
import { screen } from '@testing-library/react';

import { renderWithProviders } from '@src/tests/render';
import PostTypeCard from './PostTypeCard';

const PostTypes = () => {
  const [value, setValue] = useState('discussion');
  return (
    <Form.RadioSet name="postType" value={value} onChange={(e) => setValue(e.target.value)}>
      <PostTypeCard value="discussion" selected={value === 'discussion'} type="Discussion" icon={<Post />} />
      <PostTypeCard value="question" selected={value === 'question'} type="Question" icon={<Help />} />
    </Form.RadioSet>
  );
};

describe('PostTypeCard', () => {
  it('names each radio once, after its post type', () => {
    renderWithProviders(<PostTypes />, { discussionContext: {} });

    expect(screen.getByRole('radio', { name: 'Discussion' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Question' })).not.toBeChecked();
  });
});
