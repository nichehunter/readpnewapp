"use client";

import { Tag } from "antd";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  FlagOutlined,
  FieldTimeOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { fNumberDoublePoint } from "@/utils/number";

const formatDate = (value) =>
  value ? dayjs(value).format("DD MMM YYYY") : "Not provided";

export default function ProjectOverviewExtra({ project }) {
  const startDate = project?.planned_start_date;
  const endDate = project?.planned_end_date;
  const actualStartDate = project?.actual_start_date;
  const actualEndDate = project?.actual_end_date;

  const validDates =
    startDate &&
    endDate &&
    dayjs(startDate).isValid() &&
    dayjs(endDate).isValid();

  const duration = validDates
    ? dayjs(endDate).diff(dayjs(startDate), "day")
    : null;

  return (
    <div className="rea-project-overview-extra">
      <div className="rea-project-overview-extra__heading">
        <FlagOutlined />

        <div>
          <h4>Implementation Overview</h4>
          <p>Current project stage and planned implementation schedule.</p>
        </div>
      </div>

      <div className="rea-project-overview-extra__grid">
        <div className="rea-project-overview-extra__item">
          <span className="rea-project-overview-extra__label">
            <FlagOutlined />
            Current Stage
          </span>

          <div className="rea-project-overview-extra__value">
            {project?.stage ? (
              <>
                {<Tag color="green">{project?.stage_code}</Tag>}
                <span>{project?.stage}</span>
              </>
            ) : (
              <span className="rea-project-overview-extra__empty">
                Not started
              </span>
            )}
          </div>
        </div>

        <div className="rea-project-overview-extra__item">
          <span className="rea-project-overview-extra__label">
            <FieldTimeOutlined />
            Estimated Budget
          </span>

          <div className="rea-project-overview-extra__value">
            {fNumberDoublePoint(project?.estimated_budget) ?? "Not provided"}
          </div>
        </div>

        <div className="rea-project-overview-extra__item">
          <span className="rea-project-overview-extra__label">
            <FieldTimeOutlined />
            Planned Duration
          </span>

          <div className="rea-project-overview-extra__value">
            {duration !== null ? `${duration} days` : "Not provided"}
          </div>
        </div>

        <div className="rea-project-overview-extra__item">
          <span className="rea-project-overview-extra__label">
            <FieldTimeOutlined />
            Actual Duration
          </span>

          <div className="rea-project-overview-extra__value">
            {actualStartDate &&
            actualEndDate &&
            dayjs(actualStartDate).isValid() &&
            dayjs(actualEndDate).isValid() ? (
              `${dayjs(actualEndDate).diff(dayjs(actualStartDate), "day")} days`
            ) : (
              <span className="rea-project-overview-extra__empty">
                Not provided
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
