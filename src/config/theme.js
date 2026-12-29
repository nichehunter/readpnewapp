export const colors = {
  primary: "#78B83D",
  primaryDark: "#176B3A",
  primaryDeep: "#104D2B",

  gold: "#F5C928",
  goldDark: "#D6A000",

  primaryLight: "#EDF7E7",

  background: "#F6F8F5",
  surface: "#FFFFFF",

  text: "#253347",
  textSecondary: "#64748B",
  border: "#E5EAE3",

  success: "#16803C",
  warning: "#D6A000",
  error: "#DC2626",
  info: "#2563EB",
};

export const theme = {
  token: {
    colorPrimary: colors.primaryDark,
    colorSuccess: colors.success,
    colorWarning: colors.warning,
    colorError: colors.error,
    colorInfo: colors.info,

    colorText: colors.text,
    colorTextSecondary: colors.textSecondary,
    colorBgLayout: colors.background,
    colorBgContainer: colors.surface,
    colorBorder: colors.border,

    borderRadius: 8,
    controlHeight: 40,
    fontFamily: "Arial, sans-serif",
  },

  components: {
    Layout: {
      headerBg: colors.primaryDeep,
      siderBg: colors.surface,
      bodyBg: colors.background,
    },

    Menu: {
      itemSelectedBg: colors.primaryLight,
      itemSelectedColor: colors.primaryDark,
      itemHoverBg: "#F3F8EE",
      itemHoverColor: colors.primaryDark,
      itemBorderRadius: 8,
    },

    Button: {
      primaryShadow: "none",
      borderRadius: 8,
      controlHeight: 40,
    },

    Table: {
      headerBg: "#F0F5ED",
      headerColor: colors.text,
      rowHoverBg: "#F7FBF4",
    },

    Card: {
      borderRadiusLG: 12,
    },
  },
};
