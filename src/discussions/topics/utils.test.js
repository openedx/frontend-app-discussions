import { DiscussionProvider } from '../../data/constants';
import countFilteredTopics from './utils';

const courseTopics = {
  topics: {
    ncw1: { id: 'ncw1', name: 'General' },
    ncw2: { id: 'ncw2', name: 'Announcements' },
    t1: { id: 't1', name: 'Week one' },
    t2: { id: 't2', name: 'Week two' },
    t3: { id: 't3', name: 'Exam' },
  },
  nonCoursewareIds: ['ncw1', 'ncw2'],
  categoryIds: ['Chapter A', 'Finals'],
  topicsInCategory: {
    'Chapter A': ['t1', 't2'],
    Finals: ['t3'],
  },
};

describe('countFilteredTopics', () => {
  test.each([
    { filter: '', provider: DiscussionProvider.LEGACY, count: 5 },
    { filter: '', provider: DiscussionProvider.OPEN_EDX, count: 2 },
    { filter: ' GENERAL ', provider: DiscussionProvider.LEGACY, count: 1 },
    { filter: 'week', provider: DiscussionProvider.LEGACY, count: 2 },
    { filter: 'week', provider: DiscussionProvider.OPEN_EDX, count: 0 },
    // A matching category counts all of its topics.
    { filter: 'chapter', provider: DiscussionProvider.LEGACY, count: 2 },
    { filter: 'nothing', provider: DiscussionProvider.LEGACY, count: 0 },
  ])('counts $count topics for \'$filter\' with the $provider provider', ({ filter, provider, count }) => {
    expect(countFilteredTopics(courseTopics, filter, provider)).toEqual(count);
  });

  it('counts nothing before the topics have loaded', () => {
    expect(countFilteredTopics({
      topics: {}, nonCoursewareIds: [], categoryIds: [], topicsInCategory: {},
    }, 'a', DiscussionProvider.LEGACY)).toEqual(0);
  });
});
