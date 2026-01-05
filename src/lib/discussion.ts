import { graphql, type GraphQlQueryResponseData } from "@octokit/graphql";

const REPO_NAME = "gh-discussion-cms";
const OWNER = "rootEnginear";

const PUBLISHED_LABEL = "cms:state:published";

const client = graphql.defaults({
  headers: { authorization: `token ${import.meta.env.TOKEN}` },
});

export const getDiscussions = async (): Promise<
  { number: number; title: string; slug: string }[]
> => {
  const resp = await client<GraphQlQueryResponseData>(
    `query Discussions($name: String!, $owner: String!) {
  repository(name: $name, owner: $owner) {
    discussions(first: 10) {
      nodes {
        number
        title
        labels(first: 10) {
          nodes {
            name
          }
        }
      }
    }
  }
}`,
    {
      name: REPO_NAME,
      owner: OWNER,
    }
  );

  const data = resp.repository.discussions.nodes
    .filter(
      (discussion) =>
        discussion.labels.nodes.find((node) => node.name === PUBLISHED_LABEL) &&
        extractSlugFromRawTitle(discussion.title).slug !== undefined
    )
    .map((discussion) => ({
      number: discussion.number,
      ...extractSlugFromRawTitle(discussion.title),
    }));

  return data;
};

export const getDiscussion = async (number: number): Promise<{ body: string }> => {
  const resp = await client<GraphQlQueryResponseData>(
    `query Discussion($name: String!, $owner: String!, $number: Int!) {
  repository(name: $name, owner: $owner) {
    discussion(number: $number) {
      body
    }
  }
}`,
    {
      name: REPO_NAME,
      owner: OWNER,
      number,
    }
  );

  return resp.repository.discussion;
};

const extractSlugFromRawTitle = (
  rawTitle: string
): { title: string; slug: string | undefined } => {
  const [title, slug] = rawTitle
    .replace(/(.+)\[(.+?)\]$/g, "$1\uE000$2")
    .split("\uE000")
    .map((e: string) => e.trim());

  return {
    title,
    slug,
  };
};
