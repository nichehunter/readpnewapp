import {
  CheckCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  StopOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

// UI availability only.
// Backend must independently validate permissions and transitions.
// Active and Completed statuses are determined automatically.
export const CONTRACT_ACTIONS = {
  draft: ["approve"],
  approved: ["suspend", "terminate"],
  active: ["suspend", "terminate"],
  suspended: ["resume", "terminate"],
  completed: ["close"],
  terminated: [],
  closed: [],
};

export const ACTION_DEFINITIONS = {
  approve: {
    label: "Approve Contract",
    title: "Approve contract?",
    description:
      "This contract will be approved. Activation will be handled automatically by the system.",
    icon: <CheckCircleOutlined />,
    status: "approved",
  },

  suspend: {
    label: "Suspend Contract",
    title: "Suspend contract?",
    description: "This contract will be suspended until it is resumed.",
    icon: <PauseCircleOutlined />,
    status: "suspended",
  },

  resume: {
    label: "Resume Contract",
    title: "Resume contract?",
    description: "The contract will return to active status.",
    icon: <PlayCircleOutlined />,
    status: "active",
  },

  terminate: {
    label: "Terminate Contract",
    title: "Terminate contract?",
    description:
      "Termination may affect contractual obligations and may not be reversible.",
    icon: <StopOutlined />,
    status: "terminated",
    danger: true,
  },

  close: {
    label: "Close Contract",
    title: "Close contract?",
    description:
      "Close the contract after all applicable closeout requirements have been met.",
    icon: <SafetyCertificateOutlined />,
    status: "closed",
  },
};
