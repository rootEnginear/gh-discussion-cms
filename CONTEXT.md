# Discussion-backed Blog

This context describes how content authored in GitHub Discussions becomes part of a public blog.

## Language

**Author**:
The GitHub actor who writes a source Discussion or comment. When present, Threadform captures the actor's `login`, optional public `displayName`, `avatarUrl`, and GitHub `profileUrl` in the source query; a Dev uses `login` when `displayName` is absent. The Author itself may be `null` when the source account is deleted or otherwise unavailable.
_Avoid_: Dev, Reader

**Dev**:
The person who integrates and configures Threadform, transforms snapshot data, and chooses how the final product presents it.
_Avoid_: Author, Integrator

**Reader**:
The person who reads the final product and follows its link to interact on GitHub.
_Avoid_: User, Dev

**Discussion**:
The GitHub source record for authoring and the sole place where readers comment or react. A discussion does not appear on the public blog merely because it exists.
_Avoid_: Issue, local comment thread

**Draft Post**:
A discussion intended for eventual publication that does not carry the Publish Label. It is absent from every public build, regardless of its other labels.
_Avoid_: Unpublished article

**Publish Label**:
The sole publication marker whose presence makes a discussion eligible for the public build. All other labels have no publication consequence.
_Avoid_: Published status, release label

**Category**:
The single native GitHub Discussion category selected by the author to group a post broadly.
_Avoid_: Topic, label

**Topic**:
A subject such as frontend or JavaScript derived from a label recognized by the project's configured topic prefix. A post may have multiple topics, and topics never affect publication.
_Avoid_: Category, tag

**Published Post**:
The public, build-time snapshot produced from a discussion carrying the Publish Label. Its captured content and engagement remain unchanged until a later build.
_Avoid_: Article, live discussion

**Published Date**:
The time when the source Discussion first became published on GitHub, not when it received the Publish Label or entered a site build.
_Avoid_: Build date, label date

**Modified Date**:
The time when the Discussion's authored content was last edited. Engagement, labels, and rebuilds do not change it.
_Avoid_: Updated date, rebuild date

**Complete Snapshot**:
A Published Post containing every eligible comment, reply, Reaction Summary, Upvote Summary, and Poll Snapshot visible at build time. A snapshot is never silently truncated when a safety limit is reached.
_Avoid_: Partial post, best-effort snapshot

**Published Comment**:
A non-minimized discussion comment captured with a Published Post while retaining its reply hierarchy. A minimized comment and its entire reply subtree are excluded.
_Avoid_: Feedback, review

**Accepted Answer**:
The Published Comment GitHub marks as the answer to a Discussion in an answerable Category. It retains its chronological position even when accessed directly for separate presentation.
_Avoid_: Featured comment, pinned reply

**Reaction Summary**:
The captured `{ kind, count }` pair for each nonzero GitHub reaction kind on a Published Post or Published Comment. `kind` is a typed semantic string rather than presentation data; Threadform supplies a separate default emoji map for Dev convenience. A Reaction Summary never identifies individual reactors.
_Avoid_: Reaction list, reactor list

**Upvote Summary**:
The captured upvote count for a Published Post or Published Comment. It remains distinct from emoji reactions even when a project presents it alongside Reaction Summaries, and a project may omit it entirely.
_Avoid_: Upvote reaction, voter list

**Poll Snapshot**:
The optional, read-only capture of a Discussion poll's question, options in authored order, aggregate option counts, and total vote count. It contains no voter identities or viewer-specific state and refreshes only with a later Complete Snapshot.
_Avoid_: Live poll, ballot, voter list

**Post Slug**:
The explicit, unique, and stable URL identifier declared alongside a discussion's readable title. It remains unchanged when the readable title is edited.
_Avoid_: Generated slug, slug label, frontmatter slug
