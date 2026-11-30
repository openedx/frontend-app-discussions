import { act, renderHook } from '@testing-library/react';

import { initializeMockApp } from '@edx/frontend-platform/testing';

import { LearnersOrdering } from '../../../data/constants';
import { createTestQueryClient, seedQueryData } from '../../../tests/queryClient';
import { createWrapper } from '../../../tests/render';
import { courseConfigQuery, DEFAULT_CONFIG } from '../../data/apiHooks';
import {
  DEFAULT_LEARNER_POST_FILTER, useLearnersContext, useLearnerSortedBy,
} from './LearnersContext';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const renderLearnersHook = (config) => {
  const queryClient = createTestQueryClient();
  if (config) {
    seedQueryData(queryClient, courseConfigQuery(courseId).queryKey, { ...DEFAULT_CONFIG, ...config });
  }
  return renderHook(() => ({ ...useLearnersContext(), effectiveSortedBy: useLearnerSortedBy() }), {
    wrapper: createWrapper({ queryClient, discussionContext: { courseId } }),
  });
};

describe('LearnersContext', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3, username: 'abc123', administrator: true, roles: [],
      },
    });
  });

  it('starts with the initial values', () => {
    const { result } = renderLearnersHook();

    expect(result.current).toMatchObject({
      sortedBy: null,
      usernameSearch: null,
      postFilter: {
        postType: 'all',
        status: 'statusAll',
        orderBy: 'lastActivityAt',
        cohort: '',
      },
    });
    expect(result.current.postFilter).toBe(DEFAULT_LEARNER_POST_FILTER);
  });

  it('updates the sort, the search and the post filter', () => {
    const { result } = renderLearnersHook();
    const postFilter = { ...DEFAULT_LEARNER_POST_FILTER, postType: 'discussion' };

    act(() => result.current.setSortedBy(LearnersOrdering.BY_RECENCY));
    act(() => result.current.setUsernameSearch('learner-2'));
    act(() => result.current.setPostFilter(postFilter));

    expect(result.current).toMatchObject({
      sortedBy: LearnersOrdering.BY_RECENCY,
      usernameSearch: 'learner-2',
      postFilter,
      effectiveSortedBy: LearnersOrdering.BY_RECENCY,
    });
  });

  describe('useLearnerSortedBy', () => {
    it('sorts by activity before the config loads', () => {
      const { result } = renderLearnersHook();
      expect(result.current.effectiveSortedBy).toEqual(LearnersOrdering.BY_LAST_ACTIVITY);
    });

    it('sorts by activity for learners', () => {
      const { result } = renderLearnersHook({});
      expect(result.current.effectiveSortedBy).toEqual(LearnersOrdering.BY_LAST_ACTIVITY);
    });

    it.each([
      ['moderators', { hasModerationPrivileges: true }],
      ['group TAs', { isGroupTa: true }],
    ])('sorts by flags for %s', (_name, config) => {
      const { result } = renderLearnersHook(config);
      expect(result.current.effectiveSortedBy).toEqual(LearnersOrdering.BY_FLAG);
    });

    it('prefers the user\'s choice', () => {
      const { result } = renderLearnersHook({ hasModerationPrivileges: true });

      act(() => result.current.setSortedBy(LearnersOrdering.BY_LAST_ACTIVITY));

      expect(result.current.effectiveSortedBy).toEqual(LearnersOrdering.BY_LAST_ACTIVITY);
    });
  });
});
