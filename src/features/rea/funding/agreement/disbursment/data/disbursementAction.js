import {
  CheckCircleOutlined,
  PauseCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";

// UI availability only.
// Backend must independently validate transitions and permissions.
export const DISBURSEMENT_ACTIONS = {
  expected: ["receive", "cancel"],
  // received: ["reverse"],
  received: [],
  reversed: [],
  cancelled: [],
};

export const ACTION_DEFINITIONS = {
  receive: {
    label: "Receive",
    title: "Receive disbursement?",
    description: "The disbursement will be marked as received.",
    icon: <CheckCircleOutlined />,
  },

  // reverse: {
  //   label: "Reverse Disbursement",
  //   title: "Reverse disbursement?",
  //   description: "The received disbursement will be reversed.",
  //   icon: <PauseCircleOutlined />,
  // },

  cancel: {
    label: "Cancel",
    title: "Cancel disbursement?",
    description:
      "Cancellation may affect funding operations and may not be reversible.",
    icon: <StopOutlined />,
    danger: true,
  },
};
