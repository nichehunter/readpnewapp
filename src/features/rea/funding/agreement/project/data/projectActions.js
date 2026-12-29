import {
  CheckCircleOutlined,
  StopOutlined,
  SendOutlined,
} from "@ant-design/icons";

// UI availability only.
// Backend must independently validate transitions and permissions.
export const PROJECT_ACTIONS = {
  draft: ["submit", "cancel"],
  submitted: ["approve", "reject", "cancel"],
  approved: [],
  rejected: ["submit"],
  cancelled: [],
};

export const ACTION_DEFINITIONS = {
  submit: {
    label: "Submit for Approval",
    title: "Submit agreement?",
    description: "The agreement will be submitted for approval.",
    icon: <SendOutlined />,
  },

  approve: {
    label: "Approve Agreement",
    title: "Approve agreement?",
    description: "This approves the submitted agreement.",
    icon: <CheckCircleOutlined />,
  },

  reject: {
    label: "Reject Agreement",
    title: "Reject agreement?",
    description: "This rejects the submitted agreement.",
    icon: <StopOutlined />,
    danger: true,
  },

  cancel: {
    label: "Cancel",
    title: "Cancel agreement?",
    description:
      "Cancellation may affect funding operations and may not be reversible.",
    icon: <StopOutlined />,
    danger: true,
  },
};
