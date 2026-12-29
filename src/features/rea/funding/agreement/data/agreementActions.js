import {
  SendOutlined,
  CheckCircleOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";

// UI availability only.
// Backend must independently validate transitions and permissions.
export const AGREEMENT_ACTIONS = {
  draft: ["submit", "cancel"],
  submitted: ["approve", "cancel"],
  approved: ["cancel"],
  active: ["suspend", "cancel"],
  suspended: ["resume", "cancel"],
  completed: [],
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

  suspend: {
    label: "Suspend Agreement",
    title: "Suspend agreement?",
    description: "The agreement will be suspended until resumed.",
    icon: <PauseCircleOutlined />,
  },

  resume: {
    label: "Resume Agreement",
    title: "Resume agreement?",
    description:
      "The backend will determine the applicable status from the agreement dates.",
    icon: <PlayCircleOutlined />,
  },

  cancel: {
    label: "Cancel Agreement",
    title: "Cancel agreement?",
    description:
      "Cancellation may affect funding operations and may not be reversible.",
    icon: <StopOutlined />,
    danger: true,
  },
};
