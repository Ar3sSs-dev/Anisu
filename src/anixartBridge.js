const defaultApiHost = "api-s.anixsekai.com";
const apiHosts = [defaultApiHost, "api.anixart.app", "api.anixart.tv", "api.anixsekai.com"];

const methods = {
  auth: ["signIn"],
  channel: ["getBlog"],
  client: ["call"],
  collection: [
    "all",
    "info",
    "getCollectionReleases",
    "getCollectionFavorites",
    "addCollectionFavorite",
    "removeCollectionFavorite",
  ],
  discover: [
    "getInteresting",
    "getDiscussing",
    "getComments",
    "getWatching",
    "getRecommendations",
  ],
  notification: [
    "countNotifications",
    "getNotifications",
    "removeAllNotifications",
  ],
  profile: [
    "info",
    "getBookmarks",
    "getFavorites",
    "getFriends",
    "getFriendRequests",
    "sendFriendRequest",
    "hideFriendRequest",
    "removeFriendRequest",
    "getVotedReleases",
  ],
  release: [
    "filter",
    "info",
    "getDubbers",
    "getDubberSources",
    "getEpisodes",
    "getRelatedReleases",
    "getComments",
    "getCommentReplies",
    "addComment",
    "voteComment",
    "addToProfileList",
    "addFavorite",
    "removeFavorite",
    "markEpisodeAsWatched",
    "addToHistory",
  ],
  search: ["releases", "profiles"],
  settings: [
    "getCurrentProfileSettings",
    "getLoginInfo",
    "getSocial",
    "setStatus",
    "setSocial",
    "setPrivacyStats",
    "setPrivacyCounts",
    "setPrivacySocial",
    "setPrivacyFriendRequests",
    "changeLogin",
    "changeEmail",
    "confirmChangeEmail",
    "changePassword",
    "getBadges",
    "editBadge",
    "removeBadge",
  ],
};

function isValidRequest(host, token, group, method, args) {
  if (typeof host !== "string" || !apiHosts.includes(host)) return false;
  if (token != null && (typeof token !== "string" || token.length > 4096)) return false;
  if (typeof group !== "string" || typeof method !== "string") return false;
  if (!Object.hasOwn(methods, group) || !methods[group].includes(method)) return false;
  if (!Array.isArray(args) || args.length > 8) return false;
  return true;
}

function createEndpoints(invoke, token = null) {
  const endpoints = {};
  for (const [group, groupMethods] of Object.entries(methods)) {
    endpoints[group] = Object.fromEntries(
      groupMethods.map((method) => [
        method,
        (...args) => invoke(group, method, args),
      ]),
    );
  }
  endpoints.client.token = token;
  return endpoints;
}

module.exports = { apiHosts, defaultApiHost, methods, isValidRequest, createEndpoints };
