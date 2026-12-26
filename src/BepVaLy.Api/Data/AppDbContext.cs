using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options);
