export const WORKSPACES = {
  STAFF: "staff",
  CONTRACTOR: "contractor",
  CONTRACT_MANAGER: "contract_manager",
  UNKNOWN: "unknown",
};

const staffTitleWorkspaces = [
  {
    title: "contract_manager",
    workspace: WORKSPACES.CONTRACT_MANAGER,
  },
];

const workspaceHomeRoutes = {
  [WORKSPACES.STAFF]: "/dashboard",
  [WORKSPACES.CONTRACTOR]: "/contractor/dashboard",
  [WORKSPACES.CONTRACT_MANAGER]: "/contract-manager/dashboard",
  [WORKSPACES.UNKNOWN]: "/unauthorized",
};

export const getUserWorkspace = (user, titles = []) => {
  const userType = user?.user_type?.trim().toLowerCase();

  switch (userType) {
    case "staff": {
      const matchedTitle = staffTitleWorkspaces.find((item) =>
        titles.includes(item.title),
      );

      return matchedTitle?.workspace ?? WORKSPACES.STAFF;
    }

    case "contractor":
      return WORKSPACES.CONTRACTOR;

    default:
      return WORKSPACES.UNKNOWN;
  }
};

export const getHomeRoute = (user, titles = []) => {
  const workspace = getUserWorkspace(user, titles);

  return workspaceHomeRoutes[workspace];
};
