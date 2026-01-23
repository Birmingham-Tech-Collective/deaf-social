using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DeafSocial.Infrastructure.Postgres.Migrations
{
    /// <inheritdoc />
    public partial class AddEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("CREATE EXTENSION IF NOT EXISTS postgis;");
            migrationBuilder.CreateTable(
                name: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organiser_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    description = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    start_at_utc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    duration = table.Column<TimeSpan>(type: "interval", nullable: false),
                    max_capacity = table.Column<int>(type: "integer", nullable: true),
                    tags = table.Column<string[]>(type: "text[]", nullable: true),
                    accessibility_information = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    guest_count = table.Column<int>(type: "integer", nullable: false),
                    location_location_type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    location_location_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    location_location_description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    location_online_url = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    location_postcode = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    timezone = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_events", x => x.id);
                    table.ForeignKey(
                        name: "fk_events_users_organiser_user_id",
                        column: x => x.organiser_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "event_bookings",
                columns: table => new
                {
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    booking_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    booked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    cancelled = table.Column<bool>(type: "boolean", nullable: false),
                    cancellation_reason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_event_bookings", x => new { x.event_id, x.user_id });
                    table.ForeignKey(
                        name: "fk_event_bookings_events_event_id",
                        column: x => x.event_id,
                        principalTable: "events",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_event_bookings_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_event_bookings_user_id",
                table: "event_bookings",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_events_organiser_user_id",
                table: "events",
                column: "organiser_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_events_start_at_utc",
                table: "events",
                column: "start_at_utc");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "event_bookings");

            migrationBuilder.DropTable(
                name: "events");
        }
    }
}
