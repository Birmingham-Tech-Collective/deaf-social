using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DeafSocial.Infrastructure.Postgres.Migrations
{
    /// <inheritdoc />
    public partial class AddLocationPlaceId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "location_place_id",
                table: "events",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "location_place_id",
                table: "events");
        }
    }
}
