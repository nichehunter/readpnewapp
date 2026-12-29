"use client";

import {
  UserOutlined,
  IdcardOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

import DetailPage from "@/components/common/DetailPage";
import { StaffProfile } from "./detail";

export default function StaffDetail({ userId, onBack, onEdit }) {
  const tabs = [
    {
      key: "profile",
      label: "Profile",
      icon: <UserOutlined />,
      content: <StaffProfile />,
    },
    {
      key: "titles",
      label: "Titles",
      icon: <IdcardOutlined />,
      content: (
        <div>
          <h3>Assigned Titles</h3>
          <p>User titles will appear here.</p>
        </div>
      ),
    },
    {
      key: "permissions",
      label: "Permissions",
      icon: <SafetyCertificateOutlined />,
      content: (
        <div>
          <h3>User Permissions</h3>
          <p>Assigned user permissions will appear here.</p>
        </div>
      ),
    },
  ];

  return (
    <DetailPage
      title="Staff Details"
      description="View and manage staff information, assigned titles, and permissions."
      tabs={tabs}
      defaultActiveTab="profile"
      onBack={onBack}
      onEdit={() => onEdit?.(userId)}
      editLabel="Edit Staff"
    />
  );
}
