"use client";

import { Modal, Button } from "antd";
import { AuditOutlined } from "@ant-design/icons";

import { ContractMaterialTab } from "../data";

export const MaterialApprovalModal = ({
  open = false,
  contractId,
  materialId,
  canReview = false,
  onClose,
  onSuccess,
}) => {
  const handleSuccess = (response) => {
    onSuccess?.(response);
  };

  return (
    <Modal
      open={open}
      centered
      width={1400}
      mask={{ closable: false }}
      destroyOnHidden
      onCancel={onClose}
      title={
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <AuditOutlined
            style={{
              fontSize: 22,
              color: "#578c30",
            }}
          />

          <span>Contract Material Approval</span>
        </div>
      }
      footer={<Button onClick={onClose}>Close</Button>}
      styles={{
        body: {
          maxHeight: "75vh",
          overflowY: "auto",
          paddingTop: 16,
        },
      }}
    >
      {open && contractId && materialId && (
        <ContractMaterialTab
          key={`${contractId}-${materialId}`}
          contractId={contractId}
          materialId={materialId}
          canReview={canReview}
          onSuccess={handleSuccess}
        />
      )}
    </Modal>
  );
};
