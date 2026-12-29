"use client";

import { useCallback } from "react";
import { App } from "antd";

export default function useNotification() {
  const { notification } = App.useApp();

  const showSuccess = useCallback(
    (title, description) => {
      notification.success({
        title: title,
        description,
        placement: "bottomRight",
        duration: 4,
        className: "rea-notification rea-notification--success",
      });
    },
    [notification],
  );

  const showError = useCallback(
    (title, description) => {
      notification.error({
        title: title,
        description,
        placement: "bottomRight",
        duration: 5,
        className: "rea-notification rea-notification--error",
      });
    },
    [notification],
  );

  const showWarning = useCallback(
    (title, description) => {
      notification.warning({
        title: title,
        description,
        placement: "bottomRight",
        duration: 4,
        className: "rea-notification rea-notification--warning",
      });
    },
    [notification],
  );

  const showInfo = useCallback(
    (title, description) => {
      notification.info({
        title: title,
        description,
        placement: "bottomRight",
        duration: 4,
        className: "rea-notification rea-notification--info",
      });
    },
    [notification],
  );

  return {
    showSuccess,
    showError,
    showWarning,
    showInfo,
  };
}
