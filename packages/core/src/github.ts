export const DISCUSSIONS_QUERY = /* GraphQL */ `
  query ThreadformDiscussions($owner: String!, $name: String!, $after: String) {
    repository(owner: $owner, name: $name) {
      discussions(
        first: 50
        after: $after
        orderBy: { field: CREATED_AT, direction: DESC }
      ) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          number
          title
          labels(first: 50) {
            pageInfo { hasNextPage endCursor }
            nodes { name }
          }
        }
      }
    }
    rateLimit { cost }
  }
`;

export const DISCUSSION_QUERY = /* GraphQL */ `
  query ThreadformPost($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      discussion(number: $number) {
        id
        number
        url
        title
        body
        bodyHTML
        createdAt
        publishedAt
        lastEditedAt
        closed
        locked
        upvoteCount
        author {
          login
          avatarUrl
          url
          ... on User { name }
        }
        category { id name slug isAnswerable }
        reactionGroups {
          content
          reactors(first: 1) { totalCount }
        }
        poll {
          id
          question
          totalVoteCount
          options(
            first: 100
            orderBy: { field: AUTHORED_ORDER, direction: ASC }
          ) {
            pageInfo { hasNextPage endCursor }
            nodes { id option totalVoteCount }
          }
        }
      }
    }
    rateLimit { cost }
  }
`;

export const LABELS_QUERY = /* GraphQL */ `
  query ThreadformLabels($id: ID!, $after: String) {
    node(id: $id) {
      ... on Discussion {
        labels(first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes { name }
        }
      }
    }
    rateLimit { cost }
  }
`;

const COMMENT_FIELDS = /* GraphQL */ `
  id
  url
  body
  bodyHTML
  createdAt
  publishedAt
  lastEditedAt
  isAnswer
  isMinimized
  upvoteCount
  author {
    login
    avatarUrl
    url
    ... on User { name }
  }
  reactionGroups {
    content
    reactors(first: 1) { totalCount }
  }
`;

export const COMMENTS_QUERY = /* GraphQL */ `
  query ThreadformComments(
    $owner: String!
    $name: String!
    $number: Int!
    $after: String
  ) {
    repository(owner: $owner, name: $name) {
      discussion(number: $number) {
        comments(first: 100, after: $after) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            ${COMMENT_FIELDS}
            replies(first: 1) { totalCount }
          }
        }
      }
    }
    rateLimit { cost }
  }
`;

export const REPLIES_QUERY = /* GraphQL */ `
  query ThreadformReplies($id: ID!, $after: String) {
    node(id: $id) {
      ... on DiscussionComment {
        replies(first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes {
            ${COMMENT_FIELDS}
            replies(first: 1) { totalCount }
          }
        }
      }
    }
    rateLimit { cost }
  }
`;

export const POLL_OPTIONS_QUERY = /* GraphQL */ `
  query ThreadformPollOptions($id: ID!, $after: String) {
    node(id: $id) {
      ... on DiscussionPoll {
        options(
          first: 100
          after: $after
          orderBy: { field: AUTHORED_ORDER, direction: ASC }
        ) {
          pageInfo { hasNextPage endCursor }
          nodes { id option totalVoteCount }
        }
      }
    }
    rateLimit { cost }
  }
`;
