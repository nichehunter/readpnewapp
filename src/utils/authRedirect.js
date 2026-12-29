export const getDashboardRoute = (userType) => {
  switch (userType?.toLowerCase()) {
    case "staff":
      return "/dashboard";

    case "contractor":
      return "/contractor/dashboard";

    default:
      return "/unauthorized";
  }
};
