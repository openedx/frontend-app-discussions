import { DiscussionProvider } from '../../data/constants';

/**
 * Count the legacy topics that match `filter`.
 * @param {object} courseTopics What `useCourseTopics()` returns.
 * @param {string} filter The topic filter.
 * @param {string} provider The course's discussion provider.
 */
export default function countFilteredTopics(courseTopics, filter, provider) {
  let count = 0;
  const query = filter?.trim().toLowerCase();
  // Counting non-courseware topics
  const nonCoursewareTopicsList = courseTopics.nonCoursewareIds?.map(
    id => courseTopics.topics[id],
  ).filter(item => (query
    ? item.name.toLowerCase().includes(query)
    : true
  ));
  count += nonCoursewareTopicsList?.length ?? 0;
  // Counting legacy topics
  if (provider === DiscussionProvider.LEGACY) {
    const categories = courseTopics?.categoryIds;
    const filteredTopics = categories?.map(categoryId => {
      const topics = courseTopics.topicsInCategory[categoryId]?.map(
        id => courseTopics.topics[id],
      ) || [];
      const matchesFilter = query ? categoryId?.toLowerCase().includes(query) : true;
      return topics.filter(
        topic => (
          query
            ? (topic.name.toLowerCase()
                .includes(query) || matchesFilter)
            : true
        ),
      );
    });
    count += [].concat(...filteredTopics).length;
  }
  return count;
}
