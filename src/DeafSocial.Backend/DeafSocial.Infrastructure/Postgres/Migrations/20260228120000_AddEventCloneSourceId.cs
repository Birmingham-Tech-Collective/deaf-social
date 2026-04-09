using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DeafSocial.Infrastructure.Postgres.Migrations
{
    /// <inheritdoc />
    public partial class AddEventCloneSourceId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "source_event_id",
                table: "events",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_events_source_event_id",
                table: "events",
                column: "source_event_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_events_source_event_id",
                table: "events");

            migrationBuilder.DropColumn(
                name: "source_event_id",
                table: "events");
        }
    }
}
